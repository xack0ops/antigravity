export const getLocalDateString = (date = new Date()) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

// 오전 8시를 하루 경계로 하는 날짜 키 (YYYY-MM-DD)
// 예: 17일 오전 7시 59분 -> 16일, 17일 오전 8시 00분 -> 17일
export const getReportDateString = (nowMs = Date.now()) => {
  const boundaryDate = new Date(nowMs - (8 * 60 * 60 * 1000));
  return getLocalDateString(boundaryDate);
};

// Timestamp / ISO string / YYYY-MM-DD 값을 오전 8시 기준 YYYY-MM-DD로 변환
export const toReportDateString = (value) => {
  if (!value) return null;
  if (typeof value === 'string') {
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) return getReportDateString(parsed.getTime());
    return null;
  }
  if (typeof value?.toDate === 'function') {
    return getReportDateString(value.toDate().getTime());
  }
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return getReportDateString(value.getTime());
  }
  if (typeof value?.seconds === 'number') {
    return getReportDateString(value.seconds * 1000);
  }
  return null;
};
