export interface GuideSectionSchedule {
  day: string;
  title: string;
  plan: string;
}

export interface GuideStayArea {
  area: string;
  bestFor: string;
  note: string;
}

export interface GuideSeasonNote {
  season: string;
  months: string;
  note: string;
}

export interface GuideFaq {
  q: string;
  a: string;
}

export interface DestinationFullGuide {
  overviewParagraphs: string[];
  howToReach: {
    air: string;
    train: string;
    road: string;
  };
  suggestedSchedule: GuideSectionSchedule[];
  whereToStay: GuideStayArea[];
  seasonBreakdown: GuideSeasonNote[];
  budgetTiers: {
    budget: string;
    midRange: string;
    comfort: string;
  };
  localEtiquette: string[];
  faqs: GuideFaq[];
}
