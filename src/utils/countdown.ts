export interface ChristmasCountdown {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  isChristmasDay: boolean;
  targetYear: number;
}

export function getChristmasCountdown(now: Date = new Date()): ChristmasCountdown {
  const year = now.getFullYear();
  const isDec25 = now.getMonth() === 11 && now.getDate() === 25;

  if (isDec25) {
    return {
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      isChristmasDay: true,
      targetYear: year,
    };
  }

  let target = new Date(year, 11, 25, 0, 0, 0, 0);
  if (now.getTime() > new Date(year, 11, 25, 23, 59, 59, 999).getTime()) {
    target = new Date(year + 1, 11, 25, 0, 0, 0, 0);
  }

  const diffMs = Math.max(0, target.getTime() - now.getTime());
  const days = Math.floor(diffMs / 86_400_000);
  const hours = Math.floor((diffMs % 86_400_000) / 3_600_000);
  const minutes = Math.floor((diffMs % 3_600_000) / 60_000);
  const seconds = Math.floor((diffMs % 60_000) / 1_000);

  return {
    days,
    hours,
    minutes,
    seconds,
    isChristmasDay: false,
    targetYear: target.getFullYear(),
  };
}
