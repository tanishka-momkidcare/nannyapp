/**
 * Vendor bank accounts: /api/v1/vendor/bank-accounts (auth).
 * Account numbers only ever come back masked.
 */

import Axios from './Axios';
import {apiRequest, invalidData, isRecord, requireString} from './apiRequest';
import {config} from '../constants/config';
import type {ProofFile} from './pickProofFile';

export type AccountType = 'Saving' | 'Current';

export type PassbookFile = {id: string; fileName: string; fileType: string; uploadedAt: string};

export type BankAccount = {
  id: string;
  maskedAccountNumber: string;
  accountHolderName: string;
  accountType: AccountType;
  ifsc: string;
  bankName?: string;
  branch?: string;
  status: string;
  isPrimary: boolean;
  requestedPrimary: boolean;
  passbook: PassbookFile[];
};

export type BankDetails = {
  accountHolderName: string;
  accountType: AccountType;
  accountNumber: string;
  ifsc: string;
  branch?: string;
};

const BASE = '/bank-accounts';
const MULTIPART = {'Content-Type': 'multipart/form-data'};

function parseFile(value: unknown, path: string): PassbookFile {
  if (!isRecord(value)) return invalidData(path);
  return {
    id: requireString(value, 'id', path),
    fileName: requireString(value, 'fileName', path),
    fileType: requireString(value, 'fileType', path),
    uploadedAt: requireString(value, 'uploadedAt', path),
  };
}

function parseAccount(value: unknown, index: number): BankAccount {
  const path = `accounts[${index}]`;
  if (!isRecord(value)) return invalidData(path);
  const {accountType, isPrimary, requestedPrimary, passbook, bankName, branch} = value;
  if (accountType !== 'Saving' && accountType !== 'Current') return invalidData(`${path}.accountType`);
  if (typeof isPrimary !== 'boolean') return invalidData(`${path}.isPrimary`);
  if (typeof requestedPrimary !== 'boolean') return invalidData(`${path}.requestedPrimary`);
  if (!Array.isArray(passbook)) return invalidData(`${path}.passbook`);
  return {
    id: requireString(value, 'id', path),
    maskedAccountNumber: requireString(value, 'maskedAccountNumber', path),
    accountHolderName: requireString(value, 'accountHolderName', path),
    accountType,
    ifsc: requireString(value, 'ifsc', path),
    bankName: typeof bankName === 'string' ? bankName : undefined,
    branch: typeof branch === 'string' ? branch : undefined,
    status: requireString(value, 'status', path),
    isPrimary,
    requestedPrimary,
    passbook: passbook.map((file, i) => parseFile(file, `${path}.passbook[${i}]`)),
  };
}

function passbookForm(proof: ProofFile, fields: Record<string, string> = {}): FormData {
  const form = new FormData();
  Object.entries(fields).forEach(([key, value]) => form.append(key, value));
  // The browser needs the File itself; React Native uploads from the uri.
  const part = proof.file ?? {uri: proof.uri, name: proof.name, type: proof.type};
  form.append('passbook', part as Blob);
  return form;
}

export async function listBankAccounts(): Promise<BankAccount[]> {
  const {data} = await apiRequest(BASE);
  return Array.isArray(data) ? data.map(parseAccount) : invalidData('accounts');
}

export async function createBankAccount(details: BankDetails, proof: ProofFile): Promise<void> {
  await apiRequest(BASE, {method: 'POST', data: passbookForm(proof, details), headers: MULTIPART});
}

export async function updateBankAccount(id: string, changes: Partial<BankDetails>): Promise<void> {
  await apiRequest(`${BASE}/${id}`, {method: 'PATCH', data: changes});
}

export async function makePrimaryBankAccount(id: string): Promise<void> {
  await apiRequest(`${BASE}/${id}/primary`, {method: 'PATCH'});
}

export async function deleteBankAccount(id: string): Promise<void> {
  await apiRequest(`${BASE}/${id}`, {method: 'DELETE'});
}

export async function addPassbook(accountId: string, proof: ProofFile): Promise<void> {
  await apiRequest(`${BASE}/${accountId}/passbook`, {method: 'POST', data: passbookForm(proof), headers: MULTIPART});
}

export async function deletePassbook(accountId: string, fileId: string): Promise<void> {
  await apiRequest(`${BASE}/${accountId}/passbook/${fileId}`, {method: 'DELETE'});
}

/** The private file itself; goes through Axios so the token is refreshed when needed. */
export async function downloadPassbook(accountId: string, fileId: string): Promise<Blob> {
  const {data} = await Axios.get<Blob>(`${config.API_HOST}/api/v1/vendor${BASE}/${accountId}/passbook/${fileId}`, {
    responseType: 'blob',
  });
  return data;
}
