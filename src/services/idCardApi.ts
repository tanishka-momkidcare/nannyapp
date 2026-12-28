import {ApiError, apiRequest, invalidData, isRecord, requireString} from './apiRequest';

export class IdNotGeneratedError extends ApiError {
  constructor() {
    super('आपका डिजिटल आईडी कार्ड अभी नहीं बना है।');
  }
}

function optional(source: Record<string, unknown>, key: string, path: string) {
  return source[key] === null ? null : requireString(source, key, path);
}

function calendarDate(value: string, path: string) {
  const [year, month, day] = value.split('-').map(Number);
  const days = new Date(year, month, 0).getDate();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || month < 1 || month > 12 || day < 1 || day > days) {
    return invalidData(path);
  }
  return value;
}

function timestamp(source: Record<string, unknown>, key: string) {
  const value = requireString(source, key, 'currentShift');
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}.*(Z|[+-]\d{2}:\d{2})$/.test(value) || !Number.isFinite(Date.parse(value))) {
    return invalidData(`currentShift.${key}`);
  }
  return value;
}

function parseCard(card: unknown) {
  if (card == null) throw new IdNotGeneratedError();
  if (!isRecord(card)) return invalidData('card');
  if (card.mkcId == null || (typeof card.mkcId === 'string' && !card.mkcId.trim())) {
    throw new IdNotGeneratedError();
  }
  const {age, services} = card;
  if (age !== null && (typeof age !== 'number' || !Number.isInteger(age) || age < 0)) return invalidData('card.age');
  if (!Array.isArray(services)) return invalidData('card.services');
  const start = optional(card, 'serviceStartDate', 'card');
  return {
    mkcId: requireString(card, 'mkcId', 'card'),
    name: optional(card, 'name', 'card'),
    profileImage: optional(card, 'profileImage', 'card'),
    age,
    mobile: optional(card, 'mobile', 'card'),
    email: optional(card, 'email', 'card'),
    address: optional(card, 'address', 'card'),
    category: requireString(card, 'category', 'card'),
    services: services.map((service: unknown) =>
      typeof service === 'string' && service ? service : invalidData('card.services')),
    serviceStartDate: start === null ? null : calendarDate(start, 'card.serviceStartDate'),
  };
}

function parseClient(client: unknown) {
  if (client === null) return null;
  if (!isRecord(client)) return invalidData('currentClient');
  const field = (key: string) => requireString(client, key, 'currentClient');
  return {
    name: field('name'),
    mobile: field('mobile'),
    address: field('address'),
    service: optional(client, 'service', 'currentClient'),
    serviceType: optional(client, 'serviceType', 'currentClient'),
    startDate: calendarDate(field('startDate'), 'currentClient.startDate'),
    endDate: calendarDate(field('endDate'), 'currentClient.endDate'),
    tenure: field('tenure'),
  };
}

/** The first eligible GET issues a permanent ID. Only call from the focused ID screen. */
export async function fetchIdCard(signal: AbortSignal) {
  const {data} = await apiRequest('/id-card', {
    method: 'GET', signal, headers: {Accept: 'application/json', 'Cache-Control': 'no-store'},
  });
  if (data == null) throw new IdNotGeneratedError();
  if (!isRecord(data)) return invalidData('data');
  const card = parseCard(data.card);
  const shift = data.currentShift;
  if (shift !== null && !isRecord(shift)) return invalidData('currentShift');
  return {
    card,
    currentClient: parseClient(data.currentClient),
    currentShift: shift === null ? null : {startTime: timestamp(shift, 'startTime'), endTime: timestamp(shift, 'endTime')},
  };
}

export type DigitalId = Awaited<ReturnType<typeof fetchIdCard>>;
