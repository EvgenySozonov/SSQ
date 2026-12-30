export const ids = {
  users: {
    owner: '018f0000-0000-7000-8000-000000000001',
    manager: '018f0000-0000-7000-8000-000000000002',
    foreman: '018f0000-0000-7000-8000-000000000003',
    accountant: '018f0000-0000-7000-8000-000000000004',
  },
  clients: {
    kovaleva: '018f0000-0000-7000-8000-000000000101',
    stroy: '018f0000-0000-7000-8000-000000000102',
    gavrilov: '018f0000-0000-7000-8000-000000000103',
  },
  projects: {
    presnya: '018f0000-0000-7000-8000-000000000201',
    istra: '018f0000-0000-7000-8000-000000000202',
    leninsky: '018f0000-0000-7000-8000-000000000203',
  },
  leads: {
    kovaleva: '018f0000-0000-7000-8000-000000000301',
    stroy: '018f0000-0000-7000-8000-000000000302',
    gavrilov: '018f0000-0000-7000-8000-000000000303',
  },
} as const;

export const demoPassword = 'demo-пароль-1';

export const users = [
  { id: ids.users.owner, email: 'owner@ssq.test', name: 'Созонов Е.', roles: ['owner'] },
  { id: ids.users.manager, email: 'manager@ssq.test', name: 'Иванов А.', roles: ['manager'] },
  { id: ids.users.foreman, email: 'foreman@ssq.test', name: 'Петров С.', roles: ['foreman'] },
  { id: ids.users.accountant, email: 'accountant@ssq.test', name: 'Смирнова О.', roles: ['accountant'] },
];

export const clients = [
  {
    id: ids.clients.kovaleva,
    kind: 'person' as const,
    displayName: 'Ковалёва М.',
    contacts: [{ fullName: 'Ковалёва Мария', phone: '+7 916 111-22-33', phoneNorm: '+79161112233', isPrimary: true }],
  },
  {
    id: ids.clients.stroy,
    kind: 'company' as const,
    displayName: 'ООО «СтройПартнёр»',
    inn: '7701234567',
    contacts: [{ fullName: 'Орлов Дмитрий', phone: '+7 926 222-33-44', phoneNorm: '+79262223344', isPrimary: true }],
  },
  {
    id: ids.clients.gavrilov,
    kind: 'person' as const,
    displayName: 'Гаврилов А.',
    contacts: [{ fullName: 'Гаврилов Артём', phone: '+7 903 333-44-55', phoneNorm: '+79033334455', isPrimary: true }],
  },
];

export const leads = [
  {
    id: ids.leads.kovaleva,
    source: 'hero-cta',
    name: 'Мария',
    phoneRaw: '+7 916 111-22-33',
    phoneNorm: '+79161112233',
    message: 'Электрика в новостройке, 78 м²',
    status: 'converted' as const,
    clientId: ids.clients.kovaleva as string | null,
    projectId: ids.projects.presnya as string | null,
  },
  {
    id: ids.leads.stroy,
    source: 'service-page',
    name: 'Дмитрий',
    phoneRaw: '+7 926 222-33-44',
    phoneNorm: '+79262223344',
    message: 'Умный дом, коттедж 180 м²',
    status: 'qualified' as const,
    clientId: null,
    projectId: null,
  },
  {
    id: ids.leads.gavrilov,
    source: 'contacts-page',
    name: 'Артём',
    phoneRaw: '+7 903 333-44-55',
    phoneNorm: '+79033334455',
    message: 'Перенос щита в квартире',
    status: 'new' as const,
    clientId: null,
    projectId: null,
  },
];

export const projects = [
  {
    id: ids.projects.presnya,
    clientId: ids.clients.kovaleva,
    title: 'Квартира на Пресне, электрика',
    address: 'Москва, Пресненская наб., 12',
    status: 'active' as const,
    members: [
      { userId: ids.users.manager, role: 'manager' as const },
      { userId: ids.users.foreman, role: 'foreman' as const },
    ],
    stages: [
      { title: 'Черновые работы', sort: 1, weight: 50 },
      { title: 'Чистовая', sort: 2, weight: 30 },
      { title: 'Пусконаладка', sort: 3, weight: 20 },
    ],
  },
  {
    id: ids.projects.istra,
    clientId: ids.clients.stroy,
    title: 'Коттедж в Истре, умный дом',
    address: 'МО, Истра, КП «Лесной»',
    status: 'active' as const,
    members: [{ userId: ids.users.manager, role: 'manager' as const }],
    stages: [
      { title: 'Проектирование', sort: 1, weight: 30 },
      { title: 'Монтаж', sort: 2, weight: 50 },
      { title: 'Настройка', sort: 3, weight: 20 },
    ],
  },
  {
    id: ids.projects.leninsky,
    clientId: ids.clients.gavrilov,
    title: 'Квартира на Ленинском, щит',
    address: 'Москва, Ленинский пр-т, 45',
    status: 'draft' as const,
    members: [{ userId: ids.users.manager, role: 'manager' as const }],
    stages: [{ title: 'Монтаж щита', sort: 1, weight: 100 }],
  },
];
