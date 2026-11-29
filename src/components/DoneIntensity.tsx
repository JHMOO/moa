import { createContext, useContext } from 'react';

/**
 * 달성률 칸의 진하기 (0~1). 하루 목표 횟수를 넘길수록 진해진다 (노션 1-9).
 * App 이 루틴·횟수로 만든 함수를 내려 주고, 달성률 칸들은 완료 칸의 opacity 에 곱한다.
 */
export type DoneIntensityFn = (routineId: string, dateKey: string) => number;

export const DoneIntensityContext = createContext<DoneIntensityFn>(() => 1);

export function useDoneIntensity(): DoneIntensityFn {
  return useContext(DoneIntensityContext);
}

/** 하루 목표 실패한 날인지 — 달성률 칸을 빨갛게 표시한다 */
export type TargetFailedFn = (routineId: string, dateKey: string) => boolean;

export const TargetFailedContext = createContext<TargetFailedFn>(() => false);

export function useTargetFailed(): TargetFailedFn {
  return useContext(TargetFailedContext);
}
