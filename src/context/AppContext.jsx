import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { INITIAL_DATA } from '../data/mockData';
import { DEFAULT_TIMETABLE } from '../data/timetableData';
import { WIKI_DATA } from '../data/wikiData';
import { db } from '../firebase';
import { getLocalDateString, getReportDateString } from '../utils/dateUtils';
import { 
  addDoc,
  deleteDoc,
  setDoc,
  getDoc,
  getDocs,
  collection, 
  onSnapshot, 
  doc, 
  updateDoc, 
  writeBatch, 
  query, 
  orderBy 
} from 'firebase/firestore';

const AppContext = createContext();

export const AppProvider = ({ children }) => {
  const [users, setUsers] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [wikiEntries, setWikiEntries] = useState([]);
  const [incidents, setIncidents] = useState([]);
  const [teacherMessages, setTeacherMessages] = useState([]);
  const [roles, setRoles] = useState([]);
  const [ministries, setMinistries] = useState([]);
  const [scoreTransactions, setScoreTransactions] = useState([]);
  const [scoreShop, setScoreShop] = useState([]);
  const [fineRecords, setFineRecords] = useState([]);
  const [classBudget, setClassBudget] = useState(0);
  const [budgetTransactions, setBudgetTransactions] = useState([]);
  const [marketPosts, setMarketPosts] = useState([]);
  const [laws, setLaws] = useState([]);
  const [studentNotices, setStudentNotices] = useState([]);
  const [boardGames, setBoardGames] = useState([]);
  const [boardGameRentals, setBoardGameRentals] = useState([]);
  const [jobApplications, setJobApplications] = useState([]);
  const [jobAppConfig, setJobAppConfig] = useState({ active: false, title: '' });
  const [ministerReports, setMinisterReports] = useState([]);
  const [dailyReports, setDailyReports] = useState([]);
  const [fineConfig, setFineConfig] = useState({ perIncidentCap: null, monthlyCap: null });
  const [handovers, setHandovers] = useState([]);
  const [meetingDecisions, setMeetingDecisions] = useState([]);
  const [currentUser, setCurrentUser] = useState(null);
  const [originalAdminId, setOriginalAdminId] = useState(null);
  const [currentTimetable, setCurrentTimetable] = useState({ periods: Array(6).fill('') });
  const [loading, setLoading] = useState(true);

  // 1. Initial Data Seeding & Real-time Listeners
  useEffect(() => {
    // Listen to Users
    const unsubUsers = onSnapshot(collection(db, 'users'), async (snapshot) => {
      if (snapshot.empty) {
        // 안전 장치: settings/initialized 플래그가 있으면 절대 시드하지 않음
        // (네트워크 오류나 타이밍 문제로 빈 snapshot이 와도 실데이터를 지우지 않기 위함)
        const initRef = doc(db, 'settings', 'initialized');
        const initSnap = await getDoc(initRef);
        if (initSnap.exists()) {
          console.warn("Users collection appears empty but DB is already initialized. Skipping seed.");
          return;
        }
        console.log("Database empty and not initialized. Seeding initial data...");
        seedDatabase();
      } else {
        const usersList = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        // Sort specifically to keep admin at bottom or consistent order if needed
        setUsers(usersList.sort((a,b) => a.name.localeCompare(b.name)));
      }
    });

    // Listen to Ministries
    const unsubMinistries = onSnapshot(collection(db, 'ministries'), (snapshot) => {
      if (snapshot.empty) {
        seedMinistries();
      } else {
        const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        setMinistries(list.sort((a,b) => a.id.localeCompare(b.id)));
      }
    });

    // Listen to Roles
    const unsubRoles = onSnapshot(collection(db, 'roles'), (snapshot) => {
      if (snapshot.empty) {
        seedRoles();
      } else {
        const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        setRoles(list.sort((a,b) => a.id.localeCompare(b.id)));
      }
    });

    // Listen to Tasks
    const unsubTasks = onSnapshot(collection(db, 'tasks'), (snapshot) => {
      const tasksList = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setTasks(tasksList);
      setLoading(false);

      // Auto-sync tasks action fields safely without overwriting name/frequency
      if (tasksList.length > 0) {
          const tasksWithAction = INITIAL_DATA.tasks.filter(t => t.action);
          const tasksToUpdate = [];

          tasksWithAction.forEach(localTask => {
              const dbTask = tasksList.find(t => t.id === localTask.id);
              if (dbTask && !dbTask.action) {
                  tasksToUpdate.push({ id: dbTask.id, action: localTask.action });
              }
          });

          if (tasksToUpdate.length > 0) {
              console.log("Syncing tasks with new actions (safely)...");
              const batch = writeBatch(db);
              tasksToUpdate.forEach(t => {
                  batch.update(doc(db, 'tasks', t.id), { action: t.action });
              });
              batch.commit();
          }
      }
    });

    // Listen to Wiki
    const unsubWiki = onSnapshot(collection(db, 'wiki'), (snapshot) => {
        const wikiList = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        setWikiEntries(wikiList);
    });

    // Listen to Incidents (Judicial System)
    const unsubIncidents = onSnapshot(query(collection(db, 'incidents'), orderBy('date', 'desc')), (snapshot) => {
        const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        setIncidents(list);
    });

    // Listen to Teacher Messages
    const unsubMessages = onSnapshot(
        query(collection(db, 'teacher_messages'), orderBy('timestamp', 'desc')),
        (snapshot) => {
            setTeacherMessages(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
        }
    );

    // Listen to Score Transactions
    const unsubScoreTransactions = onSnapshot(
        query(collection(db, 'score_transactions'), orderBy('timestamp', 'desc')),
        (snapshot) => {
            setScoreTransactions(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
        }
    );

    // Listen to Score Shop
    const unsubScoreShop = onSnapshot(collection(db, 'score_shop'), (snapshot) => {
        setScoreShop(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
    });

    // Listen to Fine Records
    const unsubFineRecords = onSnapshot(
        query(collection(db, 'fine_records'), orderBy('timestamp', 'desc')),
        (snapshot) => {
            setFineRecords(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
        }
    );

    // Listen to Class Budget
    const unsubClassBudget = onSnapshot(doc(db, 'settings', 'class_budget'), (docSnap) => {
        if (docSnap.exists()) {
            setClassBudget(docSnap.data().amount || 0);
        } else {
            setClassBudget(0);
        }
    });

    // Listen to Budget Transactions
    const unsubBudgetTransactions = onSnapshot(
        query(collection(db, 'budget_transactions'), orderBy('timestamp', 'desc')),
        (snapshot) => {
            setBudgetTransactions(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
        }
    );

    // Listen to Flea Market Posts
    const unsubMarketPosts = onSnapshot(
        query(collection(db, 'market_posts'), orderBy('timestamp', 'desc')),
        (snapshot) => {
            setMarketPosts(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
        }
    );

    // Listen to Laws (63법전)
    const unsubLaws = onSnapshot(
        query(collection(db, 'laws'), orderBy('order', 'asc')),
        (snapshot) => {
            setLaws(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
        }
    );

    // Listen to Student Notices (admin → student messages)
    const unsubStudentNotices = onSnapshot(
        query(collection(db, 'student_notices'), orderBy('timestamp', 'desc')),
        (snapshot) => {
            setStudentNotices(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
        }
    );

    // Listen to Board Games
    const unsubBoardGames = onSnapshot(collection(db, 'board_games'), (snapshot) => {
        setBoardGames(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
    });

    // Listen to Board Game Rentals
    const unsubBoardGameRentals = onSnapshot(
        query(collection(db, 'board_game_rentals'), orderBy('startTime', 'desc')),
        (snapshot) => {
            setBoardGameRentals(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
        }
    );

    // Listen to Job Applications
    const unsubJobApps = onSnapshot(collection(db, 'job_applications'), (snapshot) => {
        setJobApplications(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
    });

    // Listen to Job App Config
    const unsubJobAppConfig = onSnapshot(doc(db, 'settings', 'jobAppConfig'), (docSnap) => {
        if (docSnap.exists()) {
            setJobAppConfig(docSnap.data());
        } else {
            setJobAppConfig({ active: false, title: '' });
        }
    });

    // Listen to Minister Reports (장관 일일 보고)
    const unsubMinisterReports = onSnapshot(
        query(collection(db, 'minister_reports'), orderBy('date', 'desc')),
        (snapshot) => {
            setMinisterReports(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
        }
    );

    // Listen to Daily Reports (대통령 수합 일일 보고서)
    const unsubDailyReports = onSnapshot(
        query(collection(db, 'daily_reports'), orderBy('date', 'desc')),
        (snapshot) => {
            setDailyReports(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
        }
    );

    // Listen to Fine Cap Config (교사 설정 벌금 상한 — 하드코딩 없음)
    const unsubFineConfig = onSnapshot(doc(db, 'settings', 'fineConfig'), (docSnap) => {
        if (docSnap.exists()) {
            const d = docSnap.data();
            setFineConfig({
                perIncidentCap: d.perIncidentCap ?? null,
                monthlyCap: d.monthlyCap ?? null,
            });
        } else {
            setFineConfig({ perIncidentCap: null, monthlyCap: null });
        }
    });

    // Listen to Department Handovers (부서별 인수인계 3줄)
    const unsubHandovers = onSnapshot(collection(db, 'handovers'), (snapshot) => {
        setHandovers(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
    });

    // Listen to Friday Meeting Decisions (정기회의 결정 추적)
    const unsubMeetingDecisions = onSnapshot(
        query(collection(db, 'meeting_decisions'), orderBy('createdAt', 'desc')),
        (snapshot) => {
            setMeetingDecisions(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
        }
    );

    // One-time Firestore migration: clean up deprecated tasks, update t_audit_1, sync built-in role duties
    // settings/migrations.taskCleanupV1 플래그로 1회만 실행하여 교사 커스텀 업무/역할 및 추후 수정 보존
    const runTaskCleanupMigrationV1 = async () => {
        try {
            const migRef = doc(db, 'settings', 'migrations');
            const migSnap = await getDoc(migRef);
            if (migSnap.exists() && migSnap.data()?.taskCleanupV1) return;

            const DELETED_TASK_IDS = new Set([
                't_pres_1', 't_pres_2', 't_pol_1', 't_pol_3', 't_safe_1',
                't_moe_1', 't_econ_1', 't_audit_2', 't_bank_1', 't_bank_2',
                't_mat_1', 't_mat_2', 't_mat_3', 't_media_1', 't_fairy_3'
            ]);
            const UPDATED_ROLE_IDS = new Set([
                'r_president', 'r_police', 'r_mediator', 'r_briefing', 'r_wage',
                'r_audit', 'r_moe_head', 'r_material', 'r_media', 'r_avengers'
            ]);

            const [tasksSnap, rolesSnap] = await Promise.all([
                getDocs(collection(db, 'tasks')),
                getDocs(collection(db, 'roles')),
            ]);

            const batch = writeBatch(db);

            // 1) 삭제 대상 기본 업무 ID만 제거 (교사 커스텀 업무는 건드리지 않음)
            let hasAuditTask = false;
            tasksSnap.docs.forEach(taskDoc => {
                if (DELETED_TASK_IDS.has(taskDoc.id)) {
                    batch.delete(taskDoc.ref);
                } else if (taskDoc.id === 't_audit_1') {
                    hasAuditTask = true;
                    batch.update(taskDoc.ref, {
                        frequency: { type: 'specific_days', days: [5] },
                        ministerOnly: true,
                        ministryId: 'm3',
                    });
                }
            });

            if (!hasAuditTask) {
                const auditTemplate = INITIAL_DATA.tasks.find(t => t.id === 't_audit_1');
                if (auditTemplate) {
                    batch.set(doc(db, 'tasks', 't_audit_1'), { ...auditTemplate, status: 'pending' });
                }
            }

            // 2) 기본 역할의 duties 정리 (교사 커스텀 역할은 건드리지 않음)
            rolesSnap.docs.forEach(roleDoc => {
                if (UPDATED_ROLE_IDS.has(roleDoc.id)) {
                    const updatedRole = INITIAL_DATA.roles.find(r => r.id === roleDoc.id);
                    if (updatedRole) {
                        batch.update(roleDoc.ref, { duties: updatedRole.duties });
                    }
                }
            });

            // 3) 1회 실행 완료 플래그 기록
            batch.set(migRef, {
                taskCleanupV1: true,
                taskCleanupV1At: new Date().toISOString(),
            }, { merge: true });

            await batch.commit();
            console.log('Task & role cleanup migration (v1) applied once.');
        } catch (err) {
            console.error('Task cleanup migration failed:', err);
        }
    };
    runTaskCleanupMigrationV1();

    // One-time Firestore migration: rename m1 department & seeded wiki/role entries to '중앙부'
    // ministries/m1은 name 필드만 merge로 변경하여 leaders 임명 정보를 절대 덮어쓰지 않음
    const runRenameCabinetMigrationV1 = async () => {
        try {
            const migRef = doc(db, 'settings', 'migrations');
            const migSnap = await getDoc(migRef);
            if (migSnap.exists() && migSnap.data()?.renameCabinetV1) return;

            const OLD_NAME = '\uAD6D\uBB34\uD68C\uC758';
            const NEW_NAME = '중앙부';
            const replaceAll = (str) => (
                typeof str === 'string'
                    ? str.split(`주간 ${OLD_NAME}`).join(`주간 ${NEW_NAME} 회의`).split(OLD_NAME).join(NEW_NAME)
                    : str
            );

            const [wikiSnap, presRoleSnap] = await Promise.all([
                getDocs(collection(db, 'wiki')),
                getDoc(doc(db, 'roles', 'r_president')),
            ]);

            const batch = writeBatch(db);

            // 1) ministries/m1 이름만 merge로 변경 (leaders 보존)
            batch.set(doc(db, 'ministries', 'm1'), { name: NEW_NAME }, { merge: true });

            // 2) 기존 시드된 wiki 항목의 제목·본문·관련부서 명칭 교체
            wikiSnap.docs.forEach(wikiDoc => {
                const d = wikiDoc.data();
                const updates = {};
                if (typeof d.title === 'string' && d.title.includes(OLD_NAME)) updates.title = replaceAll(d.title);
                if (typeof d.content === 'string' && d.content.includes(OLD_NAME)) updates.content = replaceAll(d.content);
                if (typeof d.relatedDept === 'string' && d.relatedDept.includes(OLD_NAME)) updates.relatedDept = replaceAll(d.relatedDept);
                if (Object.keys(updates).length > 0) {
                    batch.update(wikiDoc.ref, updates);
                }
            });

            // 3) 대통령 역할 duties에 남은 이전 명칭 교체
            if (presRoleSnap.exists()) {
                const duties = presRoleSnap.data()?.duties;
                if (Array.isArray(duties) && duties.some(x => typeof x === 'string' && x.includes(OLD_NAME))) {
                    batch.update(presRoleSnap.ref, { duties: duties.map(replaceAll) });
                }
            }

            // 4) 1회 실행 완료 플래그 기록
            batch.set(migRef, {
                renameCabinetV1: true,
                renameCabinetV1At: new Date().toISOString(),
            }, { merge: true });

            await batch.commit();
            console.log('Cabinet rename migration (v1) applied once.');
        } catch (err) {
            console.error('Cabinet rename migration failed:', err);
        }
    };
    runRenameCabinetMigrationV1();

    // Daily and Weekly task reset
    const checkAndResetTasks = async () => {
        const now = new Date();
        // 8시간(8 * 60 * 60 * 1000 ms)을 빼서 오전 8시를 자정처럼 처리
        // 예: 25일 오전 7시 59분 -> 24일 오후 11시 59분으로 계산되어 24일로 취급됨. 
        // 25일 오전 8시 00분 -> 25일 오전 0시 00분으로 계산되어 25일로 취급됨.
        const resetBoundaryDate = new Date(now.getTime() - (8 * 60 * 60 * 1000));
        
        const todayStr = getLocalDateString(resetBoundaryDate);
        const isMonday = resetBoundaryDate.getDay() === 1; // 0 is Sunday, 1 is Monday

        const resetRef = doc(db, 'settings', 'taskResets');
        const resetSnap = await getDoc(resetRef);
        
        let lastDailyReset = null;
        let lastWeeklyReset = null;

        if (resetSnap.exists()) {
            lastDailyReset = resetSnap.data().lastDailyReset;
            lastWeeklyReset = resetSnap.data().lastWeeklyReset;
        }

        const needsDailyReset = lastDailyReset !== todayStr;
        
        // Date difference to prevent resetting multiple times on same Monday
        let needsWeeklyReset = false;
        if (isMonday) {
            if (!lastWeeklyReset) {
                 needsWeeklyReset = true;
            } else {
                 const diffTime = Math.abs(resetBoundaryDate - new Date(lastWeeklyReset));
                 const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)); 
                 // If it's Monday and the last weekly reset was more than 3 days ago, it's a new week
                 if (diffDays > 3) needsWeeklyReset = true;
            }
        }

        if (needsDailyReset || needsWeeklyReset) {
            console.log(`Task reset triggered. Daily: ${needsDailyReset}, Weekly: ${needsWeeklyReset}`);
            const tasksSnap = await getDocs(collection(db, 'tasks'));
            const batch = writeBatch(db);
            
            tasksSnap.docs.forEach(taskDoc => {
                const taskData = taskDoc.data();
                const freqType = taskData.frequency?.type || 'daily'; // Default to daily if undefined
                
                let shouldResetThisTask = false;

                if (needsDailyReset && (freqType === 'daily' || freqType === 'specific_days')) {
                    shouldResetThisTask = true;
                }
                if (needsWeeklyReset && freqType === 'weekly') {
                    shouldResetThisTask = true;
                }

                if (shouldResetThisTask) {
                    batch.update(taskDoc.ref, { status: 'pending' });
                }
            });

            // Save reset timestamps
            const newResetData = {
                lastDailyReset: needsDailyReset ? todayStr : lastDailyReset,
                lastWeeklyReset: needsWeeklyReset ? todayStr : lastWeeklyReset
            };
            
            batch.set(resetRef, newResetData, { merge: true });
            await batch.commit();
            console.log('Task reset complete.', newResetData);
        }
    };
    checkAndResetTasks();

    return () => {
      unsubUsers();
      unsubMinistries();
      unsubRoles();
      unsubTasks();
      unsubWiki();
      unsubIncidents();
      unsubMessages();
      unsubScoreTransactions();
      unsubScoreShop();
      unsubFineRecords();
      unsubClassBudget();
      unsubBudgetTransactions();
      unsubMarketPosts();
      unsubLaws();
      unsubStudentNotices();
      unsubBoardGames();
      unsubBoardGameRentals();
      unsubJobApps();
      unsubJobAppConfig();
      unsubMinisterReports();
      unsubDailyReports();
      unsubFineConfig();
      unsubHandovers();
      unsubMeetingDecisions();
    };
  }, []);

  // Helper to seed database
  const seedDatabase = async () => {
    const batch = writeBatch(db);
    
    // Seed Users
    INITIAL_DATA.users.forEach(user => {
      const ref = doc(db, 'users', user.id);
      batch.set(ref, { ...user, password: user.password || '1234' });
    });

    // Seed Tasks
    INITIAL_DATA.tasks.forEach(task => {
        const ref = doc(db, 'tasks', task.id);
        batch.set(ref, { ...task, status: 'pending' });
    });

    // Seed Wiki
    WIKI_DATA.forEach(item => {
        const ref = doc(db, 'wiki', item.id);
        batch.set(ref, item);
    });

    await batch.commit();

    // 초기화 플래그 저장 — 이후 실수로 재시드 방지
    await setDoc(doc(db, 'settings', 'initialized'), {
      seededAt: new Date().toISOString(),
      version: 1,
    });
    console.log("Seeding complete! Initialized flag saved.");
  };

  const seedMinistries = async () => {
    const batch = writeBatch(db);
    INITIAL_DATA.ministries.forEach(ministry => {
      const ref = doc(db, 'ministries', ministry.id);
      batch.set(ref, ministry);
    });
    await batch.commit();
  };

  const seedRoles = async () => {
    const batch = writeBatch(db);
    INITIAL_DATA.roles.forEach(role => {
      const ref = doc(db, 'roles', role.id);
      // Ensure duties is at least an empty array
      batch.set(ref, { ...role, duties: role.duties || [] });
    });
    await batch.commit();
  };

  const syncRoles = async (rolesToSync = INITIAL_DATA.roles) => {
    const batch = writeBatch(db);
    rolesToSync.forEach(role => {
      const ref = doc(db, 'roles', role.id);
      // merge:true로 status 등 다른 필드는 유지하고 duties/description만 덮어씌움
      batch.set(ref, { duties: role.duties || [], description: role.description || '', name: role.name }, { merge: true });
    });
    await batch.commit();
    console.log('Role duties/descriptions synced.');
  };

  // Restore session on mount
  useEffect(() => {
    const storedUserId = localStorage.getItem('currentUserId');
    const storedAdminId = localStorage.getItem('originalAdminId');
    
    if (users.length > 0) {
        if (storedUserId) {
            const foundUser = users.find(u => u.id === storedUserId);
            if (foundUser) setCurrentUser(foundUser);
        }
        if (storedAdminId) {
            setOriginalAdminId(storedAdminId);
        }
    }
  }, [users]);

  const login = (userId) => {
    const user = users.find(u => u.id === userId);
    if (user) {
        setCurrentUser(user);
        localStorage.setItem('currentUserId', userId);
    }
  };

  const impersonateUser = (studentId) => {
      const student = users.find(u => u.id === studentId);
      if (student && currentUser && currentUser.type === 'admin') {
          setOriginalAdminId(currentUser.id);
          localStorage.setItem('originalAdminId', currentUser.id);
          
          setCurrentUser(student);
          localStorage.setItem('currentUserId', studentId);
      }
  };

  const stopImpersonating = () => {
      if (originalAdminId) {
          const admin = users.find(u => u.id === originalAdminId);
          if (admin) {
              setCurrentUser(admin);
              localStorage.setItem('currentUserId', admin.id);
          }
          setOriginalAdminId(null);
          localStorage.removeItem('originalAdminId');
      }
  };

  const logout = () => {
      setCurrentUser(null);
      setOriginalAdminId(null);
      localStorage.removeItem('currentUserId');
      localStorage.removeItem('originalAdminId');
  };

  // Task Actions (Write to Firestore)
  const toggleTask = async (taskId) => {
    const task = tasks.find(t => t.id === taskId);
    if (!task) return;

    // Simplified toggle: only pending <-> completed
    const newStatus = task.status === 'completed' ? 'pending' : 'completed';

    // Update Firestore
    const taskRef = doc(db, 'tasks', taskId);
    await updateDoc(taskRef, { status: newStatus });
  };

  const verifyTask = async (taskId) => {
    // Keep as no-op or remove if safe, but we found usage in AdminDashboard
    // For now, let's make it just complete the task since we want everything self-managed
    const taskRef = doc(db, 'tasks', taskId);
    await updateDoc(taskRef, { status: 'completed' });
  };

  const assignStudentRoles = async (userId, ministryId, roleIds) => {
    const userRef = doc(db, 'users', userId);
    await updateDoc(userRef, { ministryId, roleIds });
  };

  const batchAssignMinistries = async (assignments) => {
    // assignments: { [userId]: ministryId }
    const batch = writeBatch(db);
    Object.entries(assignments).forEach(([userId, ministryId]) => {
      const userRef = doc(db, 'users', userId);
      if (ministryId) {
        // 해당 부서(ministryId)에 속한 모든 역할 찾기
        const deptRoles = roles.filter(r => r.ministryId === ministryId).map(r => r.id);
        batch.update(userRef, { ministryId, roleIds: deptRoles });
      } else {
        // 미배정 시 역할도 모두 초기화
        batch.update(userRef, { ministryId: null, roleIds: [] });
      }
    });
    await batch.commit();
  };

  const updatePassword = async (userId, newPassword) => {
    const userRef = doc(db, 'users', userId);
    await updateDoc(userRef, { password: newPassword });
  };
  const addMinistry = async (data) => {
    await addDoc(collection(db, 'ministries'), data);
  };
  const updateMinistry = async (id, data) => {
    await updateDoc(doc(db, 'ministries', id), data);
  };
  const deleteMinistry = async (id) => {
    await deleteDoc(doc(db, 'ministries', id));
  };

  // 부서 직책 임명 (장관 / 중앙부 대통령·국회의장·대법원장)
  // patch: { [positionKey]: userId | null }  → ministries/{id}.leaders 에 저장 (null이면 해임)
  // 학생의 현재 소속 부서(ministryId)는 절대 변경하지 않고 온라인 DB 상태를 그대로 유지합니다.
  const appointLeaders = async (ministryId, patch, positionRoleNames = null) => {
    const ministry = ministries.find(m => m.id === ministryId);
    const newLeaders = { ...(ministry?.leaders || {}), ...patch };
    const batch = writeBatch(db);
    const leaderUpdates = {};
    Object.entries(patch).forEach(([k, v]) => { leaderUpdates[`leaders.${k}`] = v || null; });
    batch.update(doc(db, 'ministries', ministryId), leaderUpdates);

    if (positionRoleNames) {
      const roleIdByPos = {};
      Object.entries(positionRoleNames).forEach(([pos, name]) => {
        const r = roles.find(x => x.ministryId === ministryId && x.name === name);
        if (r) roleIdByPos[pos] = r.id;
      });
      const positionRoleIds = Object.values(roleIdByPos);
      const hasAnyLeader = Object.keys(roleIdByPos).some(pos => newLeaders[pos]);
      if (positionRoleIds.length && hasAnyLeader) {
        users.filter(u => u.ministryId === ministryId).forEach(u => {
          const current = u.roleIds || [];
          const kept = current.filter(id => !positionRoleIds.includes(id));
          const mine = Object.entries(roleIdByPos).filter(([pos]) => newLeaders[pos] === u.id).map(([, id]) => id);
          const next = [...kept, ...mine];
          if (next.length !== current.length || next.some(id => !current.includes(id))) {
            batch.update(doc(db, 'users', u.id), { roleIds: next });
          }
        });
      }
    }
    await batch.commit();
  };
  const addRole = async (data) => {
    await addDoc(collection(db, 'roles'), data);
  };
  const updateRole = async (id, data) => {
    await updateDoc(doc(db, 'roles', id), data);
  };
  const deleteRole = async (id) => {
    await deleteDoc(doc(db, 'roles', id));
  };

  const adminAddTask = async (task) => {
    await addDoc(collection(db, 'tasks'), {
        ...task,
        status: 'pending',
        frequency: task.frequency || { type: 'daily', days: [] }
    });
  };
  const updateTask = async (id, data) => {
    await updateDoc(doc(db, 'tasks', id), data);
  };
  const deleteTask = async (id) => {
    await deleteDoc(doc(db, 'tasks', id));
  };

  const addUser = async (name) => {
    await addDoc(collection(db, 'users'), {
      name,
      type: 'student',
      password: '1234', // Default password
      ministryId: null,
      roleIds: []
    });
  };

  const deleteUser = async (userId) => {
    await deleteDoc(doc(db, 'users', userId));
  };

  // Wiki Actions
  const addWikiEntry = async (entry) => {
      // entry: { title, category, content, keywords, relatedDept }
      await addDoc(collection(db, 'wiki'), entry);
  };

  const updateWikiEntry = async (id, entry) => {
      const ref = doc(db, 'wiki', id);
      await updateDoc(ref, entry);
  };

  const deleteWikiEntry = async (id) => {
      await deleteDoc(doc(db, 'wiki', id));
  };

  // Judicial System Actions
  const addIncident = async (incident) => {
      await addDoc(collection(db, 'incidents'), {
          ...incident,
          type: incident.type || 'record',
          status: incident.status || 'pending',
          studentIds: incident.studentIds || [],
          studentNames: incident.studentNames || [],
          category: incident.category || 'other',
          isAnonymous: incident.isAnonymous || false,
          verdict: incident.verdict || null,
          resolution: incident.resolution || '',
          timestamp: new Date().toISOString(),
          updatedAt: new Date().toISOString()
      });
  };

  const updateIncident = async (id, data) => {
      const ref = doc(db, 'incidents', id);
      await updateDoc(ref, {
          ...data,
          updatedAt: new Date().toISOString()
      });
  };

  const deleteIncident = async (id) => {
      await deleteDoc(doc(db, 'incidents', id));
  };

  // Teacher Messages Actions
  const addTeacherMessage = async ({ content, authorId, authorName }) => {
      await addDoc(collection(db, 'teacher_messages'), {
          content,
          authorId,
          authorName,
          date: getLocalDateString(new Date()),
          timestamp: new Date().toISOString(),
      });
  };

  const deleteTeacherMessage = async (id) => {
      await deleteDoc(doc(db, 'teacher_messages', id));
  };

  // Score System Actions
  // isSpend: true = 점수 사용(현재점수만 감소), false = 부여/차감(현재+누적 모두 반영)
  const addScoreTransaction = async ({ userId, amount, reason, isSpend, grantedBy, grantedByName }) => {
      await addDoc(collection(db, 'score_transactions'), {
          userId,
          amount,       // positive = 부여, negative = 차감
          reason,
          isSpend: isSpend || false,
          grantedBy,
          grantedByName,
          timestamp: new Date().toISOString(),
      });
  };

  const deleteScoreTransaction = async (id) => {
      await deleteDoc(doc(db, 'score_transactions', id));
  };

  // Score Shop CRUD
  const addScoreShopItem = async (data) => {
      await addDoc(collection(db, 'score_shop'), data);
  };
  const updateScoreShopItem = async (id, data) => {
      await updateDoc(doc(db, 'score_shop', id), data);
  };
  const deleteScoreShopItem = async (id) => {
      await deleteDoc(doc(db, 'score_shop', id));
  };

  // Fine Records Actions
  const addFineRecord = async (data) => {
      await addDoc(collection(db, 'fine_records'), {
          ...data,
          status: 'unpaid', // unpaid, paid
          timestamp: new Date().toISOString()
      });
  };
  const updateFineRecordStatus = async (id, status) => {
      await updateDoc(doc(db, 'fine_records', id), { status });
  };
  const updateFineRecord = async (id, data) => {
      await updateDoc(doc(db, 'fine_records', id), data);
  };
  const updateFineConfig = async ({ perIncidentCap, monthlyCap }) => {
      await setDoc(doc(db, 'settings', 'fineConfig'), {
          perIncidentCap: perIncidentCap ? Number(perIncidentCap) : null,
          monthlyCap: monthlyCap ? Number(monthlyCap) : null,
          updatedAt: new Date().toISOString(),
      }, { merge: true });
  };

  // --- 부서별 인수인계 3줄 ---
  const saveHandover = async (ministryId, { ministryName, inProgress, cautions, nextTodo, writtenBy, writtenByName }) => {
      await setDoc(doc(db, 'handovers', ministryId), {
          ministryId,
          ministryName,
          inProgress: (inProgress || '').trim(),
          cautions: (cautions || '').trim(),
          nextTodo: (nextTodo || '').trim(),
          writtenBy,
          writtenByName,
          writtenAt: new Date().toISOString(),
          confirmedBy: null,
          confirmedByName: null,
          confirmedAt: null,
      });
  };
  const confirmHandover = async (ministryId, user) => {
      await updateDoc(doc(db, 'handovers', ministryId), {
          confirmedBy: user.id,
          confirmedByName: user.name,
          confirmedAt: new Date().toISOString(),
      });
  };

  // --- 금요일 정기회의 결정 추적 ---
  const addMeetingDecision = async ({ decision, ministryId, ministryName, dueDate, authorId, authorName }) => {
      await addDoc(collection(db, 'meeting_decisions'), {
          decision: decision.trim(),
          ministryId: ministryId || '',
          ministryName: ministryName || '공통',
          dueDate: dueDate || '',
          completed: false,
          completedAt: null,
          authorId: authorId || '',
          authorName: authorName || '',
          createdAt: new Date().toISOString(),
      });
  };
  const toggleMeetingDecision = async (id, completed) => {
      await updateDoc(doc(db, 'meeting_decisions', id), {
          completed: Boolean(completed),
          completedAt: completed ? new Date().toISOString() : null,
      });
  };
  const deleteMeetingDecision = async (id) => {
      await deleteDoc(doc(db, 'meeting_decisions', id));
  };

  // Class Budget Actions
  const updateClassBudget = async (amount) => {
      await setDoc(doc(db, 'settings', 'class_budget'), {
          amount,
          updatedAt: new Date().toISOString(),
          updatedBy: currentUser?.id
      });
  };

  const addBudgetTransaction = async (data) => {
      await addDoc(collection(db, 'budget_transactions'), {
          ...data,
          timestamp: new Date().toISOString()
      });
  };

  const deleteBudgetTransaction = async (id) => {
      await deleteDoc(doc(db, 'budget_transactions', id));
  };

  // Flea Market Actions
  const addMarketPost = async (data) => {
      await addDoc(collection(db, 'market_posts'), {
          ...data,
          status: 'active', // 'active', 'completed'
          participants: [], // For '번개' type
          timestamp: new Date().toISOString()
      });
  };

  const updateMarketPostStatus = async (id, status) => {
      await updateDoc(doc(db, 'market_posts', id), { status });
  };

  const deleteMarketPost = async (id) => {
      await deleteDoc(doc(db, 'market_posts', id));
  };

  const joinMarketPost = async (postId, user) => {
      const postRef = doc(db, 'market_posts', postId);
      const postSnap = await getDoc(postRef);
      if (postSnap.exists()) {
          const post = postSnap.data();
          const currentParticipants = post.participants || [];
          if (!currentParticipants.some(p => p.id === user.id)) {
             await updateDoc(postRef, {
                 participants: [...currentParticipants, { id: user.id, name: user.name }]
             });
          }
      }
  };

  const leaveMarketPost = async (postId, userId) => {
      const postRef = doc(db, 'market_posts', postId);
      const postSnap = await getDoc(postRef);
      if (postSnap.exists()) {
          const post = postSnap.data();
          const currentParticipants = post.participants || [];
          await updateDoc(postRef, {
              participants: currentParticipants.filter(p => p.id !== userId)
          });
      }
  };

  // Laws (63법전) Actions
  const addLaw = async (data) => {
      const currentLaws = laws.length;
      await addDoc(collection(db, 'laws'), {
          ...data,
          order: currentLaws + 1,
          createdAt: new Date().toISOString(),
          createdBy: currentUser?.id,
          createdByName: currentUser?.name
      });
  };
  const updateLaw = async (id, data) => {
      await updateDoc(doc(db, 'laws', id), {
          ...data,
          updatedAt: new Date().toISOString()
      });
  };
  const deleteLaw = async (id) => {
      await deleteDoc(doc(db, 'laws', id));
  };

  // Student Notices (admin → student direct messages)
  const addStudentNotice = async ({ content, recipientIds }) => {
      await addDoc(collection(db, 'student_notices'), {
          content,
          recipientIds,
          readBy: [],
          authorId: currentUser?.id,
          authorName: currentUser?.name,
          timestamp: new Date().toISOString(),
      });
  };
  const deleteStudentNotice = async (id) => {
      await deleteDoc(doc(db, 'student_notices', id));
  };
  const markNoticeRead = async (noticeId, userId) => {
      const { arrayUnion } = await import('firebase/firestore');
      await updateDoc(doc(db, 'student_notices', noticeId), {
          readBy: arrayUnion(userId)
      });
  };

  // Board Game Actions
  const addBoardGame = async (name) => {
      await addDoc(collection(db, 'board_games'), {
          name,
          status: 'available',
          currentRentalId: null,
          createdAt: new Date().toISOString()
      });
  };

  const deleteBoardGame = async (id) => {
      await deleteDoc(doc(db, 'board_games', id));
  };

  const rentBoardGame = async (gameId, gameName, participants) => {
      // 1. Create rental record
      const rentalRef = await addDoc(collection(db, 'board_game_rentals'), {
          gameId,
          gameName,
          borrowerId: currentUser.id,
          borrowerName: currentUser.name,
          participants, // [{id, name}]
          startTime: new Date().toISOString(),
          endTime: null,
          status: 'active'
      });
      // 2. Update board game status
      await updateDoc(doc(db, 'board_games', gameId), {
          status: 'rented',
          currentRentalId: rentalRef.id
      });
  };

  const returnBoardGame = async (gameId, rentalId) => {
      // 1. Update rental record
      await updateDoc(doc(db, 'board_game_rentals', rentalId), {
          status: 'completed',
          endTime: new Date().toISOString()
      });
      // 2. Update board game status
      await updateDoc(doc(db, 'board_games', gameId), {
          status: 'available',
          currentRentalId: null
      });
  };

  const deleteBoardGameRental = async (rentalId) => {
      await deleteDoc(doc(db, 'board_game_rentals', rentalId));
  };

  // Job Application Actions
  const submitJobApplication = async (data) => {
      // data: { userId, userName, choices: [...], reason: '' }
      const existing = jobApplications.find(a => a.userId === data.userId);
      if (existing) {
          await updateDoc(doc(db, 'job_applications', existing.id), {
              ...data,
              updatedAt: new Date().toISOString()
          });
      } else {
          await addDoc(collection(db, 'job_applications'), {
              ...data,
              timestamp: new Date().toISOString()
          });
      }
  };

  const deleteJobApplication = async (id) => {
      await deleteDoc(doc(db, 'job_applications', id));
  };

  const toggleJobAppPeriod = async (active, title) => {
      await setDoc(doc(db, 'settings', 'jobAppConfig'), {
          active,
          title,
          updatedAt: new Date().toISOString()
      }, { merge: true });

      // 기간 시작 시 학생들에게 알림 발송
      if (active) {
          const studentIds = users.filter(u => u.type === 'student').map(u => u.id);
          if (studentIds.length > 0) {
              await addDoc(collection(db, 'student_notices'), {
                  content: `📢 [업무희망서] '${title}' 제출이 시작되었습니다. 업무 탭에서 지망을 선택해주세요!`,
                  recipientIds: studentIds,
                  readBy: [],
                  authorId: currentUser?.id,
                  authorName: currentUser?.name || '관리자',
                  timestamp: new Date().toISOString(),
              });
          }
      }
  };

  const clearJobApplications = async () => {
      const batch = writeBatch(db);
      jobApplications.forEach(app => {
          batch.delete(doc(db, 'job_applications', app.id));
      });
      await batch.commit();
  };

  const saveCurrentMinistriesToHistory = async () => {
      const studentsInMinistry = users.filter(u => u.type === 'student' && u.ministryId);
      if (studentsInMinistry.length === 0) {
          alert('현재 부서가 배정된 학생이 없습니다.');
          return;
      }
      
      const now = new Date();
      const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`; // e.g. "2026-03"

      if (!window.confirm(`현재 부서가 배정된 학생 ${studentsInMinistry.length}명의 소속 정보를 '과거 부서 이력(${dateStr})'에 저장하시겠습니까?\n(이 작업 후에도 현재 배정된 부서는 그대로 유지됩니다)`)) return;

      const batch = writeBatch(db);
      let updateCount = 0;
      studentsInMinistry.forEach(student => {
          const past = student.pastMinistries || [];
          // 동일한 부서와 동일한 날짜가 이미 있는지 확인
          const exists = past.some(h => 
            (typeof h === 'string' ? h === student.ministryId : h.ministryId === student.ministryId && h.date === dateStr)
          );

          if (!exists) {
              const userRef = doc(db, 'users', student.id);
              batch.update(userRef, {
                  pastMinistries: [...past, { ministryId: student.ministryId, date: dateStr }]
              });
              updateCount++;
          }
      });
      
      if (updateCount > 0) {
          await batch.commit();
          alert(`${updateCount}명의 학생 기록이 성공적으로 저장되었습니다!`);
      } else {
          alert('저장할 새로운 기록이 없습니다 (이미 해당 월의 이력이 모든 학생에게 저장되어 있습니다).');
      }
  };

  const updateUserPastMinistries = async (userId, pastMinistries) => {
      await updateDoc(doc(db, 'users', userId), {
          pastMinistries
      });
  };

  // Helper: compute score summary for a user
  const getUserScoreSummary = (userId) => {
      const userTxns = scoreTransactions.filter(t => t.userId === userId);
      // 현재 점수: 모든 거래 합
      const currentScore = userTxns.reduce((sum, t) => sum + (t.amount || 0), 0);
      // 누적 점수: isSpend=false 거래만 합산
      const accumulatedScore = userTxns
          .filter(t => !t.isSpend)
          .reduce((sum, t) => sum + (t.amount || 0), 0);
      const creditGrade = Math.max(0, Math.floor(accumulatedScore / 10));
      return { currentScore, accumulatedScore, creditGrade };
  };

  // Enhanced Real-time Timetable Listener
  const subscribeToTimetable = (dateStr, callback) => {
    const docRef = doc(db, 'timetables', dateStr);
    return onSnapshot(docRef, (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        callback({
          periods: data.periods || Array(6).fill(''),
          events: data.events || [],
          ...data
        });
      } else {
        const date = new Date(dateStr);
        const day = date.getDay(); // 0(Sun) - 6(Sat)
        if (day >= 1 && day <= 5) {
          callback({ 
            periods: DEFAULT_TIMETABLE[day] || Array(6).fill(''), 
            events: [],
            isDefault: true 
          });
        } else {
          callback({ periods: Array(6).fill(''), events: [], isDefault: true });
        }
      }
    });
  };

  const fetchTimetable = useCallback(async (dateStr) => {
    // Note: We don't clear state here anymore to prevent blank screens.
    // The component handles date matching via currentTimetable.date.

    const docRef = doc(db, 'timetables', dateStr);
    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
        const data = docSnap.data();
        setCurrentTimetable({
          date: dateStr,
          periods: data.periods || Array(6).fill(''),
          events: data.events || [],
          ...data
        });
    } else {
        // Parse date manually to avoid UTC shift issues
        const parts = dateStr.split('-').map(Number);
        const date = new Date(parts[0], parts[1] - 1, parts[2]);
        const day = date.getDay();
        
        const defaultData = {
          date: dateStr,
          periods: Array(6).fill(''),
          events: [],
          isDefault: true
        };

        if (day >= 1 && day <= 5) {
          defaultData.periods = DEFAULT_TIMETABLE[day] || Array(6).fill('');
        }
        
        setCurrentTimetable(defaultData);
    }
  }, []);

  const deleteTimetableOverride = useCallback(async (dateStr) => {
    const docRef = doc(db, 'timetables', dateStr);
    await deleteDoc(docRef);
    // Local state will be updated via listener or subsequent fetch
  }, []);

  const saveTimetable = useCallback(async (dateStr, periods, events = []) => {
    const docRef = doc(db, 'timetables', dateStr);
    const data = {
        periods,
        events,
        lastUpdatedBy: currentUser?.id,
        updatedAt: new Date().toISOString()
    };
    await setDoc(docRef, data);
    // Optimistic update with date tracking
    setCurrentTimetable({ date: dateStr, ...data });
  }, [currentUser]);

  const fetchAllTimetables = async () => {
    const q = query(collection(db, 'timetables'));
    const querySnapshot = await getDocs(q);
    return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  };

  // --- 장관 → 대통령 → 선생님 일일 보고 체계 ---
  // 장관 보고 제출/수정 (문서 ID: `${date}_${ministryId}`)
  // 대통령이 이미 같은 날 보고서를 제출한 상태라면 daily_reports 스냅샷과 hasHelpRequest도 함께 갱신
  const submitMinisterReport = async ({
    date,
    ministryId,
    ministryName,
    ministerId,
    ministerName,
    autoSummary = [],
    note = '',
    needsHelp = false,
    helpDetail = '',
  }) => {
    const reportDate = date || getReportDateString();
    const docId = `${reportDate}_${ministryId}`;
    const ref = doc(db, 'minister_reports', docId);
    const existingSnap = await getDoc(ref);
    const nowIso = new Date().toISOString();

    const payload = {
      date: reportDate,
      ministryId,
      ministryName,
      ministerId,
      ministerName,
      autoSummary,
      note: note.trim() || '특이사항 없음',
      needsHelp: Boolean(needsHelp),
      helpDetail: needsHelp ? helpDetail.trim() : '',
      submittedAt: existingSnap.exists() ? (existingSnap.data().submittedAt || nowIso) : nowIso,
      updatedAt: nowIso,
    };

    await setDoc(ref, payload, { merge: true });

    // 같은 날 대통령 일일 보고서가 이미 제출되어 있으면 스냅샷을 자동 동기화
    const dailyRef = doc(db, 'daily_reports', reportDate);
    const dailySnap = await getDoc(dailyRef);
    if (dailySnap.exists()) {
      const existingDaily = dailySnap.data();
      const updatedSnapshots = {
        ...(existingDaily.ministerReportSnapshots || {}),
        [ministryId]: payload,
      };
      const anyMinisterNeedsHelp = Object.values(updatedSnapshots).some(r => r?.needsHelp);
      const hasHelpRequest = anyMinisterNeedsHelp || Boolean(existingDaily.hasTeacherNotice);
      await updateDoc(dailyRef, {
        [`ministerReportSnapshots.${ministryId}`]: payload,
        hasHelpRequest,
        updatedAt: nowIso,
      });
    }

    return payload;
  };

  // 대통령 수합 일일 보고서 제출/수정 (문서 ID: `${date}`)
  const submitDailyReport = async ({
    date,
    presidentId,
    presidentName,
    checkedMinistries = [],
    ministerReportSnapshots = {},
    cabinetSummary = [],
    moodScore,
    bestThing = '',
    hasTeacherNotice = false,
    teacherNotice = '',
  }) => {
    const reportDate = date || getReportDateString();
    const ref = doc(db, 'daily_reports', reportDate);
    const existingSnap = await getDoc(ref);
    const nowIso = new Date().toISOString();

    const anyMinisterNeedsHelp = Object.values(ministerReportSnapshots).some(r => r?.needsHelp);
    const hasHelpRequest = anyMinisterNeedsHelp || Boolean(hasTeacherNotice);

    const payload = {
      date: reportDate,
      presidentId,
      presidentName,
      checkedMinistries,
      ministerReportSnapshots,
      cabinetSummary,
      moodScore: Number(moodScore),
      bestThing: bestThing.trim(),
      hasTeacherNotice: Boolean(hasTeacherNotice),
      teacherNotice: hasTeacherNotice ? teacherNotice.trim() : '',
      hasHelpRequest,
      submittedAt: existingSnap.exists() ? (existingSnap.data().submittedAt || nowIso) : nowIso,
      updatedAt: nowIso,
    };

    await setDoc(ref, payload, { merge: true });
    return payload;
  };

  // 교사 전용: 특정 날짜의 일일 보고서(대통령 보고서 + 해당 날짜 모든 장관 보고) 삭제
  const deleteDailyReportByDate = async (date) => {
    if (!date) return;
    const batch = writeBatch(db);
    batch.delete(doc(db, 'daily_reports', date));
    ministerReports
      .filter(r => r.date === date)
      .forEach(r => {
        batch.delete(doc(db, 'minister_reports', r.id));
      });
    await batch.commit();
  };

  return (
    <AppContext.Provider value={{
      users, roles, ministries, tasks, wikiEntries, incidents, teacherMessages, laws,
      scoreTransactions, scoreShop, fineRecords, classBudget, budgetTransactions, marketPosts,
      boardGames, boardGameRentals, jobApplications, jobAppConfig,
      ministerReports, dailyReports, submitMinisterReport, submitDailyReport, deleteDailyReportByDate,
      currentUser, originalAdminId,
      loading,
      login, logout, impersonateUser, stopImpersonating,
      toggleTask, verifyTask, assignStudentRoles, updatePassword,
      addMinistry, updateMinistry, deleteMinistry, appointLeaders,
      addRole, updateRole, deleteRole,
      adminAddTask, updateTask, deleteTask,
      addUser, deleteUser,
      addWikiEntry, updateWikiEntry, deleteWikiEntry,
      addIncident, updateIncident, deleteIncident,
      addTeacherMessage, deleteTeacherMessage,
      addScoreTransaction, deleteScoreTransaction,
      addScoreShopItem, updateScoreShopItem, deleteScoreShopItem,
      addFineRecord, updateFineRecordStatus, updateFineRecord, fineConfig, updateFineConfig,
      handovers, saveHandover, confirmHandover,
      meetingDecisions, addMeetingDecision, toggleMeetingDecision, deleteMeetingDecision,
      updateClassBudget, addBudgetTransaction, deleteBudgetTransaction,
      addMarketPost, updateMarketPostStatus, deleteMarketPost, joinMarketPost, leaveMarketPost,
      addLaw, updateLaw, deleteLaw,
      studentNotices, addStudentNotice, deleteStudentNotice, markNoticeRead,
      addBoardGame, deleteBoardGame, rentBoardGame, returnBoardGame, deleteBoardGameRental,
      submitJobApplication, deleteJobApplication, toggleJobAppPeriod, clearJobApplications, saveCurrentMinistriesToHistory,
      updateUserPastMinistries,
      getUserScoreSummary,
      syncRoles,
      batchAssignMinistries,
      currentTimetable, fetchTimetable, saveTimetable, deleteTimetableOverride, fetchAllTimetables, subscribeToTimetable
    }}>
      {children}
    </AppContext.Provider>
  );
};

export const useAppContext = () => useContext(AppContext);
