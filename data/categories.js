// 카테고리 순서 고정 (spec)
export const CATEGORIES = [
  { id: '기본', label: '기본', icon: '💬' },
  { id: '짧은 말', label: '짧은 말', icon: '⚡' },
  { id: '입국심사', label: '입국심사', icon: '🛂' },
  { id: '공항 도착', label: '공항 도착', icon: '🛬' },
  { id: '이동', label: '이동', icon: '🚕' },
  { id: '호텔', label: '호텔', icon: '🏨' },
  { id: '산책', label: '산책', icon: '🚶' },
  { id: '식당', label: '식당', icon: '🍜' },
  { id: '칭다오', label: '칭다오', icon: '🍺' },
  { id: '결제·쇼핑', label: '결제·쇼핑', icon: '💳' },
  { id: '귀국', label: '귀국', icon: '🛫' },
  { id: '긴급', label: '긴급', icon: '🚨' },
];
export const CATEGORY_IDS = new Set(CATEGORIES.map((c) => c.id));
