export interface MenuItem {
  id: string;
  label: string;
}

export interface MenuGroup {
  id: string;
  category: string; // 이수구분 (상위 메뉴)
  description?: string;
  items: MenuItem[]; // 이수영역 (하위 메뉴)
}

/**
 * 인천대학교 개설 강좌 이수구분 및 이수영역 메뉴 데이터
 * DB에서 매번 계산하지 않고 정적으로 보관하여 운영
 */
export const COURSE_MENU_DATA: MenuGroup[] = [
  {
    id: 'advanced',
    category: '심화교양',
    description: '각 전공 및 융합 분야의 심도 있는 탐구를 위한 심화 교양',
    items: [
      { id: 'adv-all', label: '전체보기' },
      { id: 'adv-science', label: '과학기술' },
      { id: 'adv-society', label: '사회' },
      { id: 'adv-arts', label: '예술체육' },
      { id: 'adv-language', label: '외국어' },
      { id: 'adv-humanities', label: '인문' },
    ],
  },
  {
    id: 'core',
    category: '핵심교양',
    description: '균형 잡힌 사고와 소양 함양을 위한 핵심 교양 과정',
    items: [
      { id: 'core-all', label: '전체보기' },
      { id: 'core-inu', label: '(핵심)INU세미나' },
      { id: 'core-science', label: '(핵심)과학기술' },
      { id: 'core-society', label: '(핵심)사회' },
      { id: 'core-arts', label: '(핵심)예술체육' },
      { id: 'core-language', label: '(핵심)외국어' },
      { id: 'core-humanities', label: '(핵심)인문' },
    ],
  },

  {
    id: 'basic',
    category: '기초교양',
    description: '대학 수학을 위한 필수 학문 기초 능력 배양',
    items: [
      { id: 'basic-all', label: '전체보기' },
      { id: 'basic-foundation', label: '학문의기초' },
    ],
  },
];