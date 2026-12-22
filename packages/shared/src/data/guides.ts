import { GUIDES_EAST } from './guides-east';
import { GUIDES_NORTH } from './guides-north';
import type { DestinationFullGuide } from './guides-types';

export * from './guides-types';

export const DESTINATION_FULL_GUIDES: Record<string, DestinationFullGuide> = {
  ...GUIDES_EAST,
  ...GUIDES_NORTH,
};

export function getDestinationFullGuide(slug: string): DestinationFullGuide | undefined {
  return DESTINATION_FULL_GUIDES[slug];
}
