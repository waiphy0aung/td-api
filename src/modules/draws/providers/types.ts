export type DrawResult = {
  date: Date;
  session: 'MORNING' | 'AFTERNOON';
  twoD?: string;
  threeD?: string;
  source?: string;
};

export type ResultsProvider = {
  name: string;
  fetchLatest: () => Promise<DrawResult[]>;
};
