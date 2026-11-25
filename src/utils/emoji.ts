/**
 * 루틴 이름 → 이모지 자동 추천.
 *
 * 키워드는 한글·영문을 함께 넣었다. 이름에 키워드가 여러 개 걸리면
 * 더 긴(구체적인) 키워드가 이긴다. 예) "아침 스트레칭" → 🧘
 *
 * 규칙은 위에서부터 우선순위가 아니라 점수로 정해지므로, 같은 점수면
 * 배열에서 앞에 있는 규칙이 먼저 온다.
 */
interface EmojiRule {
  emoji: string;
  keywords: string[];
}

const EMOJI_RULES: EmojiRule[] = [
  { emoji: '💧', keywords: ['물마시', '물 마시', '물한잔', '물 한잔', '수분', '물', 'water', 'hydrat'] },
  { emoji: '🥛', keywords: ['우유', '단백질', '프로틴', 'milk', 'protein'] },
  { emoji: '🍵', keywords: ['녹차', '홍차', '보이차', '차 마시', '차마시', '티타임', 'tea', '말차'] },
  { emoji: '☕', keywords: ['커피', '아메리카노', '라떼', '에스프레소', 'coffee', 'espresso'] },
  { emoji: '🧘', keywords: ['명상', '요가', '스트레칭', '호흡', '마음챙', '이완', 'yoga', 'meditat', 'stretch'] },
  { emoji: '🙏', keywords: ['기도', '감사', 'pray', 'gratitude', '묵념'] },
  { emoji: '📚', keywords: ['독서', '책 읽', '책읽', '읽기', '도서', '북클럽', 'read', 'book'] },
  { emoji: '✍️', keywords: ['일기', '기록', '메모', '저널', '회고', '글쓰기', 'journal', 'diary', 'writing'] },
  { emoji: '🗣️', keywords: ['영어', '회화', '스피킹', '말하기', '단어', '일본어', '중국어', '외국어', 'english', 'speak', 'language', 'shadowing', '쉐도잉'] },
  { emoji: '💻', keywords: ['코딩', '개발', '프로그래밍', '알고리즘', '코드', 'coding', 'dev', 'leetcode', 'git'] },
  { emoji: '🧠', keywords: ['공부', '암기', '문제집', '인강', '강의', '스터디', 'study', 'quiz', 'learn'] },
  { emoji: '🎧', keywords: ['듣기', '리스닝', '음악', '팟캐스트', '클래식', 'listening', 'music', 'podcast'] },
  { emoji: '🎸', keywords: ['기타', '악기', '피아노', '연주', '드럼', 'guitar', 'piano', 'drum'] },
  { emoji: '🎨', keywords: ['그림', '그리기', '드로잉', '미술', 'draw', 'paint', 'sketch'] },
  { emoji: '🏃', keywords: ['러닝', '달리기', '조깅', '유산소', 'run', 'jog', 'running'] },
  { emoji: '🚶', keywords: ['걷기', '산책', '만보', '계단', 'walk', 'step'] },
  { emoji: '🚴', keywords: ['자전거', '사이클', '실내자전거', 'bike', 'cycle', 'cycling'] },
  { emoji: '🏋️', keywords: ['헬스', '웨이트', '근력', 'gym', 'workout', 'lifting', '스쿼트', '데드리프트'] },
  { emoji: '💪', keywords: ['홈트', '플랭크', '팔운동', '복근', '푸시업', '운동', 'exercise'] },
  { emoji: '🥗', keywords: ['식단', '샐러드', '채소', '다이어트', '건강식', 'diet', 'salad', 'vegan'] },
  { emoji: '🍎', keywords: ['과일', '사과', '간식', 'fruit', 'apple'] },
  { emoji: '💊', keywords: ['약 먹', '약먹', '비타민', '영양제', '유산균', '오메가', 'supplement', 'vitamin', 'pill', 'medicine'] },
  { emoji: '🛌', keywords: ['수면', '잠', '취침', '잠자', 'sleep', 'bed', '일찍 자'] },
  { emoji: '🌙', keywords: ['야간', '밤', '저녁', 'night', 'evening'] },
  { emoji: '☀️', keywords: ['아침', '기상', '일어나', '햇빛', '일광욕', 'morning', 'sunlight', 'sun'] },
  { emoji: '🪥', keywords: ['양치', '치실', '칫솔', 'teeth', 'brush'] },
  { emoji: '🧴', keywords: ['선크림', '자외선', '로션', '보습', '스킨', 'sunscreen', 'skincare', 'lotion'] },
  { emoji: '🧼', keywords: ['세수', '샤워', '씻기', '손씻', 'wash', 'shower'] },
  { emoji: '🧹', keywords: ['청소', '정리', '쓸기', 'clean', 'tidy', 'declutter'] },
  { emoji: '🧺', keywords: ['빨래', '설거지', '세탁', 'laundry', 'dishes', 'wash clothes'] },
  { emoji: '🚭', keywords: ['금연', '담배', '흡연', 'smoking', 'no smoke'] },
  { emoji: '🍺', keywords: ['금주', '술', '음주', 'alcohol', 'beer', '반주'] },
  { emoji: '💰', keywords: ['저축', '가계부', '용돈', '지출', '소비', 'budget', 'save money', 'money', '적금'] },
  { emoji: '📝', keywords: ['할일', '투두', '계획', '체크리스트', 'todo', 'plan', 'checklist'] },
  { emoji: '📵', keywords: ['스마트폰', '휴대폰', '핸드폰', 'sns', '인스타', '유튜브', 'screen time', '핸드폰 줄', '폰 줄'] },
  { emoji: '🐶', keywords: ['강아지', '반려견', '반려동물', '고양이', 'dog', 'pet', 'cat'] },
  { emoji: '🌱', keywords: ['식물', '화분', '물주기', '텃밭', 'plant', 'garden'] },
  { emoji: '💌', keywords: ['편지', '연락', '전화', '가족', '친구', 'call', 'message', 'letter'] },
  { emoji: '⏰', keywords: ['알람', '시간 지키', '일찍', '루틴 지키', 'alarm', 'early'] },
  { emoji: '🎯', keywords: ['목표', '도전', '챌린지', 'goal', 'challenge'] },
];

/** 추천 이모지 최대 개수 (시트에 칩으로 보여줄 수) */
export const MAX_EMOJI_SUGGESTIONS = 6;

/**
 * 이름에 맞는 이모지를 추천 순서대로 돌려준다.
 * 아무 키워드도 걸리지 않으면 빈 배열 (호출부에서 기존 이모지를 유지).
 */
export function suggestEmojis(title: string): string[] {
  const normalized = title.trim().toLowerCase();
  if (!normalized) return [];

  const scored: Array<{ emoji: string; score: number; order: number }> = [];

  EMOJI_RULES.forEach((rule, order) => {
    let score = 0;
    for (const keyword of rule.keywords) {
      if (normalized.includes(keyword)) {
        // 긴 키워드가 더 구체적이므로 가중치를 준다. (예: '물'보다 '물마시')
        score += keyword.length;
      }
    }
    if (score > 0) {
      scored.push({ emoji: rule.emoji, score, order });
    }
  });

  scored.sort((a, b) => b.score - a.score || a.order - b.order);

  const result: string[] = [];
  for (const item of scored) {
    if (!result.includes(item.emoji)) result.push(item.emoji);
    if (result.length >= MAX_EMOJI_SUGGESTIONS) break;
  }
  return result;
}
