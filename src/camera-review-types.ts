import type { Catalog, Printing } from './model';
import type { ReactNode } from 'react';

export type CameraReviewItem = { printing: Printing; quantity: number; language?: string; price?: string };

export type CameraReviewProps = {
  catalog?: Catalog;
  onConfirm: (items: CameraReviewItem[]) => void | Promise<void>;
  onCancel?: () => void;
  showLanguage?: boolean;
  showPrice?: boolean;
  renderPrintingInfo?: (printing: Printing, quantity: string) => ReactNode;
  destination?: 'inventory' | 'post' | 'deck';
};
