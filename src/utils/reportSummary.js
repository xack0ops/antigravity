import { toReportDateString } from './dateUtils';

const INCIDENT_STATUS_LABELS = {
  pending: '접수/대기',
  in_progress: '진행 중',
  resolved: '해결 완료',
  dismissed: '기각/취소',
};

/**
 * 부서별 오늘 활동 자동 정리 항목 생성
 * 반환 형식: Array<{ label: string, count: number, items: string[] }>
 */
export const buildMinistryAutoSummary = (ministryId, date, contextData, extraData = {}) => {
  const {
    fineRecords = [],
    incidents = [],
    budgetTransactions = [],
    boardGameRentals = [],
    tasks = [],
    roles = [],
    users = [],
  } = contextData || {};

  const students = users.filter(u => u.type === 'student');

  // 행정안전부 (m2)
  if (ministryId === 'm2') {
    const todayFines = fineRecords.filter(r => toReportDateString(r.timestamp) === date);
    const todayReceived = incidents.filter(inc => toReportDateString(inc.timestamp || inc.date) === date);
    const todayResolved = incidents.filter(
      inc => inc.status === 'resolved' && toReportDateString(inc.updatedAt) === date
    );

    return [
      {
        label: '오늘 벌금 입력 내역',
        count: todayFines.length,
        items: todayFines.slice(0, 10).map(f =>
          `${f.userName || '학생'} ${f.amount || ''}${f.reason ? ` (${f.reason})` : ''}`.trim()
        ),
      },
      {
        label: '오늘 재판소 접수 사건',
        count: todayReceived.length,
        items: todayReceived.slice(0, 10).map(inc => {
          const statusLabel = INCIDENT_STATUS_LABELS[inc.status] || inc.status || '접수';
          const summary = (inc.content || inc.category || '사건').slice(0, 40);
          return `[${statusLabel}] ${summary}`;
        }),
      },
      {
        label: '오늘 재판소 해결·판결',
        count: todayResolved.length,
        items: todayResolved.slice(0, 10).map(inc => {
          const outcome = inc.verdict?.outcome || inc.resolution || inc.content || '해결 완료';
          return String(outcome).slice(0, 50);
        }),
      },
    ];
  }

  // 기획재정부 (m3)
  if (ministryId === 'm3') {
    const todayTx = budgetTransactions.filter(tx => toReportDateString(tx.timestamp) === date);
    const totalAmount = todayTx.reduce((sum, tx) => sum + (Number(tx.amount) || 0), 0);
    return [
      {
        label: '오늘 예산 수입·지출',
        count: todayTx.length,
        items: todayTx.length > 0
          ? [
              `오늘 총 변동액: ${totalAmount.toLocaleString('ko-KR')}원`,
              ...todayTx.slice(0, 10).map(tx =>
                `${tx.reason || '내역'} (${(Number(tx.amount) || 0).toLocaleString('ko-KR')}원${tx.executedByName ? `, ${tx.executedByName}` : ''})`
              ),
            ]
          : [],
      },
    ];
  }

  // 교육부 (m4)
  if (ministryId === 'm4') {
    const summary = [];
    const lifeNoteDay = extraData.lifeNoteDay; // lifeNoteRecords/{date}
    if (lifeNoteDay && Object.keys(lifeNoteDay).length > 0) {
      const missingStudents = students.filter(s => {
        const st = lifeNoteDay[s.id];
        return st === 'missing' || st === 'late' || !st;
      });
      summary.push({
        label: '오늘 인생노트 미제출·지각',
        count: missingStudents.length,
        items: missingStudents.length > 0
          ? missingStudents.slice(0, 15).map(s => `${s.name} (${lifeNoteDay[s.id] === 'late' ? '지각' : '미제출'})`)
          : ['전원 제출 완료'],
      });
    } else {
      summary.push({
        label: '오늘 인생노트 점검',
        count: 0,
        items: ['오늘 기록된 인생노트 점검 내역 없음'],
      });
    }

    const latestAssignment = extraData.latestAssignment;
    if (latestAssignment) {
      const recs = latestAssignment.records || {};
      const missingAssign = students.filter(s => recs[s.id] !== 'submitted' && recs[s.id] !== 'excused');
      summary.push({
        label: `최근 과제 미제출 (${latestAssignment.title || '과제'})`,
        count: missingAssign.length,
        items: missingAssign.length > 0
          ? missingAssign.slice(0, 15).map(s => s.name)
          : ['전원 제출 완료'],
      });
    }
    return summary;
  }

  // 문화체육부 (m5)
  if (ministryId === 'm5') {
    const songRequests = (extraData.songRequests || []).filter(r => toReportDateString(r.createdAt) === date);
    const todayRentals = boardGameRentals.filter(
      r => toReportDateString(r.startTime) === date || toReportDateString(r.returnTime) === date
    );
    return [
      {
        label: '오늘 음악 신청',
        count: songRequests.length,
        items: songRequests.slice(0, 10).map(r =>
          `${r.title || '신청곡'}${r.singer ? ` - ${r.singer}` : ''} (${r.played ? '재생 완료' : '대기'})`
        ),
      },
      {
        label: '오늘 보드게임 대여·반납',
        count: todayRentals.length,
        items: todayRentals.slice(0, 10).map(r =>
          `${r.gameName || '보드게임'} (${r.borrowerName || '학생'}, ${r.status === 'returned' ? '반납' : '대여 중'})`
        ),
      },
    ];
  }

  // 환경보건부 (m6)
  if (ministryId === 'm6') {
    const m6RoleIds = new Set(roles.filter(r => r.ministryId === 'm6').map(r => r.id));
    const m6Tasks = tasks.filter(t => m6RoleIds.has(t.roleId));
    const doneTasks = m6Tasks.filter(t => t.status === 'completed' || t.status === 'verified');
    const items = m6Tasks.map(t => `${t.status === 'completed' || t.status === 'verified' ? '✅' : '⬜'} ${t.text}`);

    const summary = [
      {
        label: '오늘 청소 업무 체크 현황',
        count: doneTasks.length,
        items: m6Tasks.length > 0 ? [`완료 ${doneTasks.length}/${m6Tasks.length}건`, ...items] : [],
      },
    ];

    if (extraData.cleaningStatus) {
      summary.unshift({
        label: '장관 청소 상태 점검',
        count: 1,
        items: [extraData.cleaningStatus],
      });
    }
    return summary;
  }

  return [];
};

/**
 * 국무회의(m1) 자동 요약 참고 항목 생성 (대통령 화면용, 미보고 집계 제외)
 */
export const buildCabinetAutoSummary = (date, contextData, extraData = {}) => {
  const { laws = [], incidents = [] } = contextData || {};
  const petitions = extraData.petitions || [];

  const todayPetitions = petitions.filter(p => toReportDateString(p.createdAt) === date);
  const todayLaws = laws.filter(l => toReportDateString(l.updatedAt || l.createdAt) === date);
  const pendingIncidents = incidents.filter(inc => inc.status === 'pending' || inc.status === 'in_progress');
  const todayIncidents = incidents.filter(inc => toReportDateString(inc.timestamp || inc.date) === date);

  return [
    {
      label: '청원 현황',
      count: todayPetitions.length,
      items: [
        `오늘 새 청원 ${todayPetitions.length}건 (전체 진행 중 ${petitions.length}건)`,
        ...todayPetitions.slice(0, 5).map(p => `• ${p.title || '청원'}`),
      ],
    },
    {
      label: '학급 법안(63법전)',
      count: todayLaws.length,
      items: [
        todayLaws.length > 0
          ? `오늘 변동 ${todayLaws.length}건 (전체 ${laws.length}개 조항)`
          : `오늘 변동 없음 (전체 ${laws.length}개 조항 유지)`,
      ],
    },
    {
      label: '재판소 현황 요약',
      count: pendingIncidents.length,
      items: [
        `진행·대기 중 사건 ${pendingIncidents.length}건 · 오늘 신규 접수 ${todayIncidents.length}건`,
      ],
    },
  ];
};
