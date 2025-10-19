export type SocketEvent =
  | { type: 'draw:update'; payload: DrawUpdatePayload }
  | { type: 'bet:accepted'; payload: BetAcceptedPayload }
  | { type: 'wallet:pending_created'; payload: WalletPendingPayload };

export type DrawUpdatePayload = {
  id: string;
  date: string;
  session: 'MORNING' | 'AFTERNOON';
  twoD: string | null;
  threeD: string | null;
  publishedAt: string | null;
  source: string | null;
};

export type BetAcceptedPayload = {
  batchId: string;
  userId: string;
  session: 'MORNING' | 'AFTERNOON';
  total: number;
  itemCount: number;
};

export type WalletPendingPayload = {
  id: string;
  userId: string;
  type: 'DEPOSIT' | 'WITHDRAWAL';
  amount: number;
  paymentMethod?: 'bank_transfer' | 'kbz_pay' | 'wave_pay' | 'cb_pay' | 'aya_pay';
  createdAt: string;
};
