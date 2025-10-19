import { format } from 'date-fns';
import { ResultsProvider, DrawResult } from './types';
import { normalize2D, normalize3D } from '../../../common/validation';
import { toZonedTime } from 'date-fns-tz';

const generateMockNumber = (date: Date, session: string): string => {
  // Deterministic based on date + session
  const seed = date.getTime() + (session === 'MORNING' ? 1 : 2);
  return normalize2D(seed % 100);
};

export const createMockProvider = (): ResultsProvider => {
  return {
    name: 'MockProvider',
    fetchLatest: async (): Promise<DrawResult[]> => {
      const now = toZonedTime(new Date(), 'Asia/Yangon');
      const today = new Date(format(now, 'yyyy-MM-dd'));

      const results: DrawResult[] = [];

      // Morning draw
      results.push({
        date: today,
        session: 'MORNING',
        twoD: generateMockNumber(today, 'MORNING'),
        threeD: normalize3D(Math.floor(Math.random() * 1000)),
        source: 'Mock Provider',
      });

      // Afternoon draw
      results.push({
        date: today,
        session: 'AFTERNOON',
        twoD: generateMockNumber(today, 'AFTERNOON'),
        threeD: normalize3D(Math.floor(Math.random() * 1000)),
        source: 'Mock Provider',
      });

      return results;
    },
  };
};
