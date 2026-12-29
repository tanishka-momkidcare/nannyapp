/**
 * Vendor bank accounts: /api/v1/vendor/bank-accounts (auth).
 * Format the supplied mask or full number with lowercase x's before the last four digits.
 */

import Axios from './Axios';
import {ApiError, apiRequest, invalidData, isRecord, requireString} from './apiRequest';
import {config1} from '../constants/config';
import type {ProofFile} from './pickProofFile';

export type AccountType = 'Saving' | 'Current';
export const HOLDER_RELATIONS = ['Self', 'Mother', 'Father', 'Brother', 'Sister', 'Spouse', 'Other'] as const;
export type HolderRelation = typeof HOLDER_RELATIONS[number];

export type PassbookFile = {id: string; fileName: string; fileType: string; size: number; uploadedAt: string};

export type BankAccount = {
  id: string;
  accountNumber?: string;
  maskedAccountNumber: string;
  accountHolderName: string;
  accountHolderRelation?: HolderRelation;
  accountType: AccountType;
  ifsc: string;
  bankName?: string;
  branch?: string;
  status: 'Verified' | 'Pending Approval' | 'Rejected';
  rejectionReason?: string;
  isPrimary: boolean;
  passbook: PassbookFile[];
};

export type BankDetails = {
  accountHolderName: string;
  accountHolderRelation?: HolderRelation;
  accountType: AccountType;
  accountNumber: string;
  ifsc: string;
  bankName?: string;
  branch?: string;
};

const MULTIPART = {'Content-Type': 'multipart/form-data'};

function bankPath(...segments: string[]) {
  const devHttp = __DEV__ && /^http:\/\//i.test(config1.API_HOST);
  if (!devHttp && !/^https:\/\//i.test(config1.API_HOST)) {
    throw new ApiError('बैंक सेवाओं के लिए सुरक्षित HTTPS कनेक्शन ज़रूरी है।');
  }
  return ['/bank-accounts', ...segments.map(encodeURIComponent)].join('/');
}

function parseFile(value: unknown, path: string): PassbookFile {
  if (!isRecord(value)) return invalidData(path);
  const {size} = value;
  if (typeof size !== 'number' || !Number.isSafeInteger(size) || size <= 0) return invalidData(`${path}.size`);
  return {
    size,
    id: requireString(value, 'id', path),
    fileName: requireString(value, 'fileName', path),
    fileType: requireString(value, 'fileType', path),
    uploadedAt: requireString(value, 'uploadedAt', path),
  };
}

function parseAccount(value: unknown, index: number): BankAccount {
  const path = `accounts[${index}]`;
  if (!isRecord(value)) return invalidData(path);
  const {accountType, isPrimary, passbook, bankName, branch, status, rejectionReason} = value;
  const relation = HOLDER_RELATIONS.find(item => item === value.accountHolderRelation);
  if (value.accountHolderRelation != null && !relation) return invalidData(`${path}.accountHolderRelation`);
  if (status !== 'Verified' && status !== 'Pending Approval' && status !== 'Rejected') return invalidData(`${path}.status`);
  if (status === 'Rejected' && (typeof rejectionReason !== 'string' || !rejectionReason.trim())) {
    return invalidData(`${path}.rejectionReason`);
  }
  if (accountType !== 'Saving' && accountType !== 'Current') return invalidData(`${path}.accountType`);
  if (typeof isPrimary !== 'boolean' || (isPrimary && status === 'Rejected')) return invalidData(`${path}.isPrimary`);
  if (bankName != null && typeof bankName !== 'string') return invalidData(`${path}.bankName`);
  if (branch != null && typeof branch !== 'string') return invalidData(`${path}.branch`);
  if (!Array.isArray(passbook)) return invalidData(`${path}.passbook`);
  const {accountNumber, maskedAccountNumber} = value;
  if (accountNumber != null && (typeof accountNumber !== 'string' || !/^\d{6,20}$/.test(accountNumber))) {
    return invalidData(`${path}.accountNumber`);
  }
  if (maskedAccountNumber != null && (typeof maskedAccountNumber !== 'string'
    || !/^[*Xx•]+\d{4}$/.test(maskedAccountNumber)
    || (accountNumber && !accountNumber.endsWith(maskedAccountNumber.slice(-4))))) {
    return invalidData(`${path}.maskedAccountNumber`);
  }
  const number = maskedAccountNumber ?? accountNumber;
  if (!number) return invalidData(`${path}.accountNumber`);
  return {
    id: requireString(value, 'id', path),
    accountNumber: accountNumber ?? undefined,
    maskedAccountNumber: 'xxxx' + number.slice(-4),
    accountHolderName: requireString(value, 'accountHolderName', path),
    accountHolderRelation: relation,
    accountType,
    ifsc: requireString(value, 'ifsc', path),
    bankName: typeof bankName === 'string' ? bankName : undefined,
    branch: typeof branch === 'string' ? branch : undefined,
    status,
    rejectionReason: status === 'Rejected' ? requireString(value, 'rejectionReason', path) : undefined,
    isPrimary,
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

function parseAccounts(data: unknown): BankAccount[] {
  if (!Array.isArray(data)) return invalidData('accounts');
  const accounts = data.map(parseAccount);
  if (accounts.filter(account => account.isPrimary).length > 1) return invalidData('accounts.isPrimary');
  return accounts.sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary));
}

export async function listBankAccounts(): Promise<BankAccount[]> {
  const {data} = await apiRequest(bankPath(), {headers: {'Cache-Control': 'no-store'}});
  return parseAccounts(data);
}

export async function createBankAccount(details: BankDetails, proof: ProofFile, setAsPrimary: boolean): Promise<void> {
  const data = passbookForm(proof, {...details, setAsPrimary: String(setAsPrimary)});
  await apiRequest(bankPath(), {method: 'POST', data, headers: MULTIPART});
}

export async function updateBankAccount(id: string, changes: Partial<BankDetails> & {setAsPrimary?: boolean}): Promise<void> {
  await apiRequest(bankPath(id), {method: 'PATCH', data: changes});
}

export async function toggleBankPrimary(account: BankAccount): Promise<BankAccount[]> {
  const {data} = await apiRequest(bankPath(account.id, 'toggle-primary'), {method: 'PATCH'});
  const accounts = parseAccounts(data);
  const updated = accounts.find(item => item.id === account.id);
  if (!updated || updated.status !== account.status || updated.isPrimary === account.isPrimary) {
    return invalidData('accounts.primary');
  }
  return accounts;
}

export async function deleteBankAccount(id: string): Promise<void> {
  await apiRequest(bankPath(id), {method: 'DELETE'});
}

export async function addPassbook(accountId: string, proof: ProofFile): Promise<void> {
  await apiRequest(bankPath(accountId, 'passbook'), {method: 'POST', data: passbookForm(proof), headers: MULTIPART});
}

export async function deletePassbook(accountId: string, fileId: string): Promise<void> {
  await apiRequest(bankPath(accountId, 'passbook', fileId), {method: 'DELETE'});
}

/** The private file itself; goes through Axios so the token is refreshed when needed. */
export async function downloadPassbook(accountId: string, fileId: string): Promise<Blob> {
  const path = bankPath(accountId, 'passbook', fileId);
  const {data} = await Axios.get<Blob>(`${config1.API_HOST}/api/v1/vendor${path}`, {
    responseType: 'blob',
  });
  return data;
}
