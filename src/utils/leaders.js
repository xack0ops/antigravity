// 부서 내부 직책(장관 / 국무회의 3부 요인) 관련 설정과 도우미 함수
// 직책 정보는 각 부서(ministries) 문서의 `leaders` 필드에 { [직책키]: userId } 형태로 저장됩니다.

export const CABINET_POSITIONS = [
    { key: 'president', label: '대통령', icon: '🇰🇷' },
    { key: 'speaker', label: '국회의장', icon: '🏛️' },
    { key: 'justice', label: '대법원장', icon: '⚖️' },
];

export const MINISTER_POSITIONS = [
    { key: 'minister', label: '장관', icon: '👑' },
];

// 국무회의(최초 1회만 적용되는 기본 임명). 이미 한 명이라도 임명되어 있으면 적용하지 않습니다.
export const DEFAULT_CABINET_LEADERS = {
    president: '허연우',
    speaker: '박수아',
    justice: '윤서은',
};

export const isCabinet = (ministry) => !!ministry && (ministry.id === 'm1' || ministry.name?.includes('국무회의'));

export const getPositions = (ministry) => (isCabinet(ministry) ? CABINET_POSITIONS : MINISTER_POSITIONS);

// 현재 그 부서 소속인 학생만 유효한 직책자로 인정 (부서 이동 시 자동으로 '미임명' 처리)
export const getLeaderId = (ministry, positionKey, users) => {
    const uid = ministry?.leaders?.[positionKey];
    if (!uid) return null;
    const u = users.find(x => x.id === uid);
    return u && u.ministryId === ministry.id ? uid : null;
};

// 학생 한 명의 직책 목록 [{ label, icon, ministry }]
export const getUserTitles = (userId, ministries, users) => {
    const titles = [];
    ministries.forEach(m => {
        getPositions(m).forEach(p => {
            if (getLeaderId(m, p.key, users) === userId) titles.push({ ...p, ministry: m });
        });
    });
    return titles;
};
