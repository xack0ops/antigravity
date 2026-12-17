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

// 특정 부서의 장관 여부 판정 (국무회의 제외, 해당 부서 소속이면서 leaders.minister === user.id)
export const isMinisterOf = (user, ministryId, ministries, users) => {
    if (!user || !ministryId) return false;
    const ministry = ministries.find(m => m.id === ministryId);
    if (!ministry || isCabinet(ministry)) return false;
    return getLeaderId(ministry, 'minister', users) === user.id;
};

// 현재 사용자가 장관으로 임명된 부서 반환 (5개 부서 중 해당 부서, 없으면 null)
export const getMinisterMinistry = (user, ministries, users) => {
    if (!user) return null;
    return ministries.find(m => !isCabinet(m) && getLeaderId(m, 'minister', users) === user.id) || null;
};

// 현재 사용자가 대통령인지 판정 (국무회의 소속이면서 leaders.president === user.id)
export const isPresident = (user, ministries, users) => {
    if (!user) return false;
    const cabinet = ministries.find(isCabinet);
    if (!cabinet) return false;
    return getLeaderId(cabinet, 'president', users) === user.id;
};

// 현재 사용자가 국회의장인지 판정 (국무회의 leaders.speaker === user.id 또는 r_speaker 역할 보유)
export const isSpeaker = (user, ministries, users) => {
    if (!user) return false;
    const cabinet = ministries.find(isCabinet);
    if (cabinet && getLeaderId(cabinet, 'speaker', users) === user.id) return true;
    return Boolean(user.roleIds?.includes('r_speaker'));
};

// 장관 보고 대상 5개 부서 (국무회의 제외)
export const getReportableMinistries = (ministries) => ministries.filter(m => !isCabinet(m));

// 특정 업무가 해당 사용자에게 배정되었는지 판정
// ministerOnly 업무는 roleId 검사를 건너뛰고 장관 판정만으로 표시/완료 체크 허용
export const isTaskAssignedToUser = (task, user, ministries, users) => {
    if (!task || !user) return false;
    if (task.ministerOnly) {
        return isMinisterOf(user, task.ministryId, ministries, users);
    }
    return Boolean(user.roleIds?.includes(task.roleId));
};

// 오늘(오전 8시 기준) 표시해야 하는 업무인지 판정
export const isTaskVisibleToday = (task, nowMs = Date.now()) => {
    const freq = task?.frequency || { type: 'daily', days: [] };
    if (freq.type === 'specific_days') {
        const resetBoundaryDate = new Date(nowMs - (8 * 60 * 60 * 1000));
        const todayDay = resetBoundaryDate.getDay(); // 0 is Sunday, 5 is Friday
        return Array.isArray(freq.days) && freq.days.includes(todayDay);
    }
    return true;
};
