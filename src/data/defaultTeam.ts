import type { AvatarOption, ExchangeDetails, Participant } from '../types/secretSanta';

export const AVATAR_OPTIONS: AvatarOption[] = [
  { id: 'santa', label: 'Santa', bgTint: '#FEE9E8', accent: '#E84A45' },
  { id: 'snowman', label: 'Snowman', bgTint: '#E6F4FE', accent: '#2D8FD5' },
  { id: 'polar-bear', label: 'Polar Bear', bgTint: '#EAF4FA', accent: '#487AA1' },
  { id: 'penguin', label: 'Penguin', bgTint: '#E5F2FC', accent: '#1F4B70' },
  { id: 'reindeer', label: 'Reindeer', bgTint: '#F5EFEA', accent: '#B86B43' },
  { id: 'elf', label: 'Elf', bgTint: '#E8F6EE', accent: '#2D8A61' },
  { id: 'gingerbread', label: 'Gingerbread', bgTint: '#F9EFE6', accent: '#B86434' },
];

export const DEFAULT_PARTICIPANTS: Participant[] = [
  {
    id: 'emp-1',
    name: 'Saman Madhusanka',
    role: 'Lead Engineer',
    avatar: 'santa',
    wishlist: '',
    excludedIds: [],
  },
  {
    id: 'emp-2',
    name: 'Anuradha Sanka',
    role: 'Senior Engineer',
    avatar: 'snowman',
    wishlist: '',
    excludedIds: [],
  },
  {
    id: 'emp-3',
    name: 'Harun Heshan',
    role: 'Software Engineer',
    avatar: 'polar-bear',
    wishlist: '',
    excludedIds: [],
  },
  {
    id: 'emp-4',
    name: 'Isuri Pathirana',
    role: 'Project Manager',
    avatar: 'penguin',
    wishlist: '',
    excludedIds: [],
  },
  {
    id: 'emp-5',
    name: 'Tharangi Rathnayaka',
    role: 'Senior QA',
    avatar: 'reindeer',
    wishlist: '',
    excludedIds: [],
  },
  {
    id: 'emp-6',
    name: 'Hiruni Nethmini',
    role: 'QA',
    avatar: 'elf',
    wishlist: '',
    excludedIds: [],
  },
  {
    id: 'emp-7',
    name: 'Vinali Samarasinghe',
    role: 'QA',
    avatar: 'gingerbread',
    wishlist: '',
    excludedIds: [],
  },
];

export const DEFAULT_EXCHANGE_DETAILS: ExchangeDetails = {
  companyName: 'Engineering & QA Team',
  eventTitle: 'Winter Secret Santa 2026',
  budget: '$25 · LKR 7,500',
  date: 'December 23, 2026',
  location: 'Main Lounge · 4:00 PM',
  organizerNote: 'Wrap your gift with a fun hint on the tag — reveal happens live at the party!',
};
