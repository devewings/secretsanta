export type AvatarId =
  | 'santa'
  | 'snowman'
  | 'polar-bear'
  | 'penguin'
  | 'reindeer'
  | 'elf'
  | 'gingerbread';

export interface AvatarOption {
  id: AvatarId;
  label: string;
  bgTint: string;
  accent: string;
}

export interface Participant {
  id: string;
  name: string;
  role: string;
  avatar: AvatarId;
  wishlist: string;
  excludedIds: string[];
}

export interface ExchangeDetails {
  companyName: string;
  eventTitle: string;
  budget: string;
  date: string;
  location: string;
  organizerNote: string;
}

export interface Assignment {
  giverId: string;
  receiverId: string;
  token: string;
  sent: boolean;
}

export interface DrawState {
  drawId: string;
  createdAt: string;
  assignments: Assignment[];
}

export interface RevealPayload {
  giverName: string;
  giverRole: string;
  giverAvatar: AvatarId;
  receiverName: string;
  receiverRole: string;
  receiverAvatar: AvatarId;
  receiverWishlist: string;
  exchange: ExchangeDetails;
  drawId: string;
}
