import React, { useState, useCallback, useRef } from 'react';
import { useAppContext } from '../context/AppContext';
import { LogOut, KeyRound, UserPlus, Trash2, ChevronDown, ChevronUp, BookOpen, Wrench, Calendar, X, Scale, BellRing, Sheet, Loader2, ExternalLink, Shield, Star, Plus, Edit2, Gamepad2, ClipboardList } from 'lucide-react';
import { db } from '../firebase';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { GOOGLE_CLIENT_ID, GOOGLE_SHEETS_SCOPE } from '../googleConfig';
import JudicialSystem from './features/JudicialSystem';
import ScheduleManager from './features/ScheduleManager';
import WikiManager from './WikiManager';
import JobManagement from './features/JobManagement';
import ScoreManager from './features/ScoreManager';
import LifeNoteManager from './features/LifeNoteManager';
import AssignmentManager from './features/AssignmentManager';
import FineRecordManager from './features/FineRecordManager';
import ClassBudgetAdmin from './features/ClassBudgetAdmin';
import StateCouncil from './features/StateCouncil';
import AdminManual from './features/AdminManual';
import BoardGameManager from './features/BoardGameManager';
import DepartmentOverview from './features/DepartmentOverview';
import DailyReportsAdmin from './features/DailyReportsAdmin';
import { getReportDateString } from '../utils/dateUtils';
import { getUserTitles, isTaskAssignedToUser } from '../utils/leaders';

const AdminDashboard = () => {
  const { users, roles, tasks, ministries, assignStudentRoles, updatePassword, addUser, deleteUser, logout, teacherMessages, deleteTeacherMessage, currentUser, scoreTransactions, scoreShop, addScoreShopItem, updateScoreShopItem, deleteScoreShopItem, getUserScoreSummary, impersonateUser, studentNotices, addStudentNotice, deleteStudentNotice, dailyReports, ministerReports } = useAppContext();
  const todayReportDate = getReportDateString();
  const hasTodayHelpRequest =
    dailyReports.some(r => r.date === todayReportDate && r.hasHelpRequest) ||
    ministerReports.some(r => r.date === todayReportDate && r.needsHelp);
  const [activeTab, setActiveTab] = useState('management'); // 'management', 'tools', 'judicial', 'messages', 'reports'
  const [messageSubTab, setMessageSubTab] = useState('inbox'); // 'inbox' | 'sent'
  const [readMessageIds, setReadMessageIds] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('admin_read_teacher_msgs') || '[]');
    } catch { return []; }
  });
  const markMessageRead = useCallback((id) => {
    setReadMessageIds(prev => {
      if (prev.includes(id)) return prev;
      const next = [...prev, id];
      try { localStorage.setItem('admin_read_teacher_msgs', JSON.stringify(next)); } catch {}
      return next;
    });
  }, []);
  const markAllMessagesRead = useCallback(() => {
    const allIds = teacherMessages.map(m => m.id);
    setReadMessageIds(allIds);
    try { localStorage.setItem('admin_read_teacher_msgs', JSON.stringify(allIds)); } catch {}
  }, [teacherMessages]);
  const unreadMessageCount = teacherMessages.filter(m => !readMessageIds.includes(m.id)).length;
  const [activeTool, setActiveTool] = useState(null); // 'timetable', etc.
  const [showAdminManual, setShowAdminManual] = useState(false);
  const [assignmentTab, setAssignmentTab] = useState('life_note'); // 'life_note' or 'assignment'
  
  const [editingPasswordId, setEditingPasswordId] = useState(null);
  const [newPassword, setNewPassword] = useState('');
  
  // Admin Password
  const [adminPassword, setAdminPassword] = useState('');
  const [isEditingAdminPw, setIsEditingAdminPw] = useState(false);
  
  // New User State
  const [newStudentName, setNewStudentName] = useState('');
  const [isAddingStudent, setIsAddingStudent] = useState(false);

  // Expanded Row State
  const [expandedStudentId, setExpandedStudentId] = useState(null);
  
  const students = users.filter(u => u.type === 'student').sort((a,b) => a.name.localeCompare(b.name));



  const handlePasswordUpdate = (userId) => {
      if(!newPassword) {
          setEditingPasswordId(null);
          return;
      }
      updatePassword(userId, newPassword);
      setEditingPasswordId(null);
      setNewPassword('');
      alert('비밀번호가 변경되었습니다!');
  };

  const handleAddStudent = (e) => {
      e.preventDefault();
      if(newStudentName.trim()) {
          addUser(newStudentName.trim());
          setNewStudentName('');
          setIsAddingStudent(false);
      }
  };

  const handleDeleteStudent = (userId, name) => {
      if(window.confirm(`${name} 학생을 정말 삭제하시겠습니까?`)) {
          deleteUser(userId);
      }
  }

  // Progress Calculation
  const getStudentProgress = (student) => {
      // ministerOnly 업무는 roleIds와 무관하게 장관에게 배정됨
      const studentTasks = tasks.filter(t => isTaskAssignedToUser(t, student, ministries, users));
      if (studentTasks.length === 0) return { total: 0, done: 0, percent: 0 };

      // Done = completed (self-checked) or verified (legacy)
      const doneCount = studentTasks.filter(t => 
        t.status === 'completed' || t.status === 'verified'
      ).length;
      
      const percent = Math.round((doneCount / studentTasks.length) * 100);
      return { total: studentTasks.length, done: doneCount, percent };
  }

  const toggleExpand = (userId) => {
      if (expandedStudentId === userId) setExpandedStudentId(null);
      else setExpandedStudentId(userId);
  }

  // 오른쪽 부서 현황에서 학생 이름을 누르면 왼쪽 목록에서 해당 학생을 펼치고 스크롤
  const focusStudent = (userId) => {
      setExpandedStudentId(userId);
      setTimeout(() => {
          document.getElementById(`student-row-${userId}`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 50);
  }

  return (
    <div className="min-h-screen bg-gray-100 p-8">
      {/* Header */}
      <div className="max-w-6xl mx-auto flex justify-between items-center mb-8">
        <div>
          <h1 className="text-3xl font-bold text-gray-800">선생님 대시보드</h1>
          <p className="text-gray-500">학생들의 역할을 관리하고 활동 현황을 확인하세요.</p>
        </div>
        <div className="flex gap-2 items-center">
            {isEditingAdminPw ? (
                <div className="flex items-center gap-1">
                    <input 
                        type="text" 
                        value={adminPassword}
                        onChange={(e) => setAdminPassword(e.target.value)}
                        placeholder="새 비밀번호"
                        className="px-2 py-1.5 border rounded-lg text-sm outline-none w-28"
                    />
                    <button 
                        onClick={() => {
                            if(adminPassword) {
                                updatePassword(currentUser.id, adminPassword);
                                alert('비밀번호가 변경되었습니다.');
                            }
                            setIsEditingAdminPw(false);
                            setAdminPassword('');
                        }}
                        className="bg-blue-500 text-white px-3 py-1.5 rounded-lg text-sm font-bold"
                    >확인</button>
                    <button onClick={() => setIsEditingAdminPw(false)} className="bg-gray-200 px-3 py-1.5 rounded-lg text-sm font-bold">취소</button>
                </div>
            ) : (
                <button 
                    onClick={() => setIsEditingAdminPw(true)}
                    className="flex items-center px-4 py-2 bg-white text-gray-700 rounded-lg shadow-sm hover:bg-gray-50 border border-gray-200 gap-2 text-sm font-bold"
                >
                    <KeyRound className="w-4 h-4" />
                    내 수첩(비번) 변경
                </button>
            )}
            <button 
                onClick={() => setShowAdminManual(true)}
                className="flex items-center px-4 py-2 bg-indigo-50 text-indigo-700 rounded-lg shadow-sm hover:bg-indigo-100 border border-indigo-200 gap-2 font-bold text-sm transition-colors"
                title="선생님 대시보드 설명서"
            >
                <BookOpen className="w-4 h-4" />
                관리자 설명서
            </button>
            <button 
            onClick={logout}
            className="flex items-center px-4 py-2 bg-white text-gray-700 rounded-lg shadow-sm hover:bg-gray-50 border border-gray-200 gap-2 font-bold text-sm"
            >
            <LogOut className="w-4 h-4" />
            로그아웃
            </button>
        </div>
      </div>

       <div className="max-w-6xl mx-auto">
          {/* Tab Navigation */}
          <div className="flex space-x-1 mb-8 bg-gray-100 p-1 rounded-xl">
            <button
              onClick={() => setActiveTab('management')}
              className={`flex-1 py-3 px-4 rounded-lg text-sm font-bold transition-all ${
                activeTab === 'management'
                  ? 'bg-white text-indigo-600 shadow-sm'
                  : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              <div className="flex items-center justify-center gap-2">
                <UserPlus size={18} />
                학생 관리
              </div>
            </button>
             <button
              onClick={() => setActiveTab('tools')}
              className={`flex-1 py-3 px-4 rounded-lg text-sm font-bold transition-all ${
                activeTab === 'tools'
                  ? 'bg-white text-indigo-600 shadow-sm'
                  : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              <div className="flex items-center justify-center gap-2">
                <Wrench size={18} />
                부서 도구함
              </div>
            </button>
            <button
              onClick={() => setActiveTab('judicial')}
              className={`flex-1 py-3 px-4 rounded-lg text-sm font-bold transition-all ${
                activeTab === 'judicial'
                  ? 'bg-white text-indigo-600 shadow-sm'
                  : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              <div className="flex items-center justify-center gap-2">
                <Scale size={18} />
                솔로몬의 재판소
              </div>
            </button>
            <button
              onClick={() => setActiveTab('messages')}
              className={`flex-1 py-3 px-4 rounded-lg text-sm font-bold transition-all ${
                activeTab === 'messages'
                  ? 'bg-white text-amber-600 shadow-sm'
                  : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              <div className="flex items-center justify-center gap-2">
                <BellRing size={18} />
                학생 전달 메시지
                {unreadMessageCount > 0 && <span className="bg-amber-500 text-white text-[10px] font-bold rounded-full min-w-[20px] h-5 px-1 flex items-center justify-center">{unreadMessageCount}</span>}
              </div>
            </button>
            <button
              onClick={() => setActiveTab('reports')}
              className={`flex-1 py-3 px-4 rounded-lg text-sm font-bold transition-all ${
                activeTab === 'reports'
                  ? 'bg-white text-indigo-600 shadow-sm'
                  : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              <div className="flex items-center justify-center gap-2">
                <ClipboardList size={18} />
                일일 보고서
                {hasTodayHelpRequest && (
                  <span className="bg-rose-500 text-white text-[10px] font-bold rounded-full px-1.5 py-0.5 leading-none">도움</span>
                )}
              </div>
            </button>
          </div>

          {/* Content Area */}
          <div className="space-y-6">
            {activeTab === 'management' && (
                <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-8">
                    {/* Student Management Panel */}
                    <div className="bg-white rounded-xl shadow-sm p-6 overflow-hidden flex flex-col max-h-[85vh] w-full max-w-6xl">
                    <div className="flex justify-between items-center mb-4">
                        <h2 className="text-xl font-bold text-gray-800 flex items-center gap-2">
                            <div className="w-2 h-8 bg-blue-500 rounded-full"></div>
                            학생 관리 & 현황
                        </h2>
                        <button 
                            onClick={() => setIsAddingStudent(!isAddingStudent)}
                            className="flex items-center gap-1 text-sm bg-blue-50 text-blue-600 px-3 py-1.5 rounded-lg font-bold hover:bg-blue-100 transition-colors"
                        >
                            <UserPlus className="w-4 h-4" /> 학생 추가
                        </button>
                    </div>

                    {/* Add Student Form */}
                    {isAddingStudent && (
                        <form onSubmit={handleAddStudent} className="mb-4 p-4 bg-blue-50 rounded-xl flex gap-2 animate-in slide-in-from-top-2">
                            <input 
                                type="text" 
                                placeholder="이름을 입력하세요" 
                                className="flex-1 px-3 py-2 rounded-lg border border-blue-200 outline-none focus:ring-2 focus:ring-blue-400"
                                value={newStudentName}
                                onChange={(e) => setNewStudentName(e.target.value)}
                                autoFocus
                            />
                            <button type="submit" className="bg-blue-500 text-white px-4 py-2 rounded-lg font-bold hover:bg-blue-600">추가</button>
                        </form>
                    )}

                    <div className="space-y-4 overflow-y-auto pr-2 flex-1">
                        {students.map(student => {
                        const progress = getStudentProgress(student);
                        const isExpanded = expandedStudentId === student.id;
                        
                        return (
                        <div key={student.id} id={`student-row-${student.id}`} className={`bg-gray-50 rounded-lg border transition-all scroll-mt-2 ${isExpanded ? 'border-blue-300 shadow-md bg-white' : 'border-gray-100 hover:border-blue-200'}`}>
                            {/* Main Row */}
                            <div className="p-4 flex items-center justify-between cursor-pointer" onClick={() => toggleExpand(student.id)}>
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 bg-white border border-gray-200 rounded-full flex items-center justify-center font-bold text-gray-600 text-lg">
                                        {student.name[0]}
                                    </div>
                                    <div>
                                        <div className="flex items-center gap-2 flex-wrap">
                                            <h3 className="font-bold text-gray-800">{student.name}</h3>
                                            {student.ministryId && (() => {
                                                const ministry = ministries.find(m => m.id === student.ministryId);
                                                return ministry ? (
                                                    <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full border ${ministry.color}`}>
                                                        {ministry.name}
                                                    </span>
                                                ) : null;
                                            })()}
                                            {getUserTitles(student.id, ministries, users).map(t => (
                                                <span key={`${t.ministry.id}-${t.key}`} className="text-[10px] font-bold px-1.5 py-0.5 rounded-full border bg-amber-50 text-amber-700 border-amber-300">
                                                    {t.icon} {t.label}
                                                </span>
                                            ))}
                                            <div className="text-xs font-bold text-gray-400 bg-gray-200 px-1.5 py-0.5 rounded">
                                                {progress.done}/{progress.total}
                                            </div>
                                        </div>
                                        <p className="text-xs text-gray-500 mt-0.5">PW: {student.password || '1234'}</p>
                                    </div>
                                </div>

                                <div className="flex items-center gap-3">
                                    {/* Progress Bar (Mini) */}
                                    <div className="w-16 h-2 bg-gray-200 rounded-full overflow-hidden">
                                        <div 
                                            className="h-full bg-green-500 transition-all duration-500" 
                                            style={{ width: `${progress.percent}%` }}
                                        ></div>
                                    </div>
                                    {isExpanded ? <ChevronUp className="w-5 h-5 text-gray-400" /> : <ChevronDown className="w-5 h-5 text-gray-400" />}
                                </div>
                            </div>

                            {/* Expanded Details */}
                            {isExpanded && (
                                <div className="px-4 pb-4 animate-in slide-in-from-top-1">
                                    <hr className="border-gray-100 mb-4" />
                                    
                                    {/* Task List */}
                                    <div className="mb-4">
                                        <h4 className="text-xs font-bold text-gray-400 uppercase mb-2">오늘의 업무 현황</h4>
                                        {progress.total === 0 ? (
                                            <p className="text-sm text-gray-400 italic">부여된 역할/업무가 없습니다.</p>
                                        ) : (
                                            <div className="space-y-2">
                                                {tasks.filter(t => isTaskAssignedToUser(t, student, ministries, users)).map(task => {
                                                    let statusColor = "bg-gray-100 text-gray-400"; // Not started
                                                    let statusText = "미완료";
                                                    
                                                    if (task.status === 'completed' || task.status === 'verified') {
                                                        statusColor = "bg-green-100 text-green-700";
                                                        statusText = "완료됨";
                                                    }

                                                    return (
                                                        <div key={task.id} className="flex items-center justify-between text-sm">
                                                            <span className="text-gray-700 truncate mr-2">{task.text}</span>
                                                            <span className={`text-[10px] px-1.5 py-0.5 rounded font-bold whitespace-nowrap ${statusColor}`}>
                                                                {statusText}
                                                            </span>
                                                        </div>
                                                    )
                                                })}
                                            </div>
                                        )}
                                    </div>

                                    {/* Admin Actions */}
                                    <div className="bg-gray-50 p-4 rounded-xl border border-gray-100 mb-3 space-y-4">
                                        {/* Ministry Select */}
                                        <div>
                                            <label className="text-xs text-gray-500 font-bold mb-1 block">소속 부서</label>
                                            <select 
                                                className="w-full px-2 py-1.5 border rounded-lg bg-white text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                                                value={student.ministryId || ''}
                                                onChange={(e) => assignStudentRoles(student.id, e.target.value, [])}
                                                onClick={(e) => e.stopPropagation()}
                                            >
                                                <option value="">부서 없음</option>
                                                {ministries.map(m => (
                                                    <option key={m.id} value={m.id}>{m.name}</option>
                                                ))}
                                            </select>
                                        </div>

                                        {/* Roles Checkboxes */}
                                        {student.ministryId && (
                                            <div>
                                                <label className="text-xs text-gray-500 font-bold mb-2 block">역할 부여 (다중 선택 가능)</label>
                                                <div className="grid grid-cols-2 gap-2" onClick={(e) => e.stopPropagation()}>
                                                    {roles.filter(r => r.ministryId === student.ministryId).map(role => (
                                                        <label key={role.id} className="flex items-center gap-2 text-sm bg-white p-2 rounded-lg border border-gray-100 cursor-pointer hover:bg-blue-50 transition-colors">
                                                            <input 
                                                                type="checkbox"
                                                                className="rounded text-blue-500 border-gray-300 w-4 h-4"
                                                                checked={student.roleIds?.includes(role.id)}
                                                                onChange={(e) => {
                                                                    const checked = e.target.checked;
                                                                    let newRoles = [...(student.roleIds || [])];
                                                                    if(checked) newRoles.push(role.id);
                                                                    else newRoles = newRoles.filter(id => id !== role.id);
                                                                    assignStudentRoles(student.id, student.ministryId, newRoles);
                                                                }}
                                                            />
                                                            {role.name}
                                                        </label>
                                                    ))}
                                                </div>
                                            </div>
                                        )}
                                        
                                        {/* Password Change */}
                                        <div className="pt-3 border-t border-gray-200">
                                            <label className="text-xs text-gray-500 font-bold mb-2 block">비밀번호 변경</label>
                                            {editingPasswordId === student.id ? (
                                                <div className="flex gap-1" onClick={(e) => e.stopPropagation()}>
                                                    <input 
                                                        type="text" 
                                                        className="w-full max-w-[150px] px-2 py-1.5 border border-blue-300 rounded-lg text-sm outline-none"
                                                        placeholder="새 암호"
                                                        value={newPassword}
                                                        onChange={(e) => setNewPassword(e.target.value)}
                                                        autoFocus
                                                    />
                                                    <button onClick={() => handlePasswordUpdate(student.id)} className="bg-blue-500 text-white px-3 py-1.5 rounded-lg text-xs font-bold">확인</button>
                                                </div>
                                            ) : (
                                                <button 
                                                    onClick={(e) => { e.stopPropagation(); setEditingPasswordId(student.id); setNewPassword(''); }}
                                                    className="w-auto px-3 py-1.5 border border-gray-200 bg-white hover:bg-gray-100 text-gray-600 rounded-lg text-sm flex items-center justify-center gap-1 font-bold transition-colors"
                                                >
                                                    <KeyRound className="w-3 h-3" />
                                                    새 비밀번호 설정
                                                </button>
                                            )}
                                        </div>
                                    </div>

                                    {/* Delete Button & Impersonate */}
                                    <div className="mt-3 flex items-center justify-between">
                                        <button 
                                            onClick={(e) => { e.stopPropagation(); impersonateUser(student.id); }}
                                            className="text-xs px-3 py-1.5 bg-indigo-50 border border-indigo-200 text-indigo-600 rounded-lg hover:bg-indigo-100 font-bold transition-colors flex items-center gap-1"
                                        >
                                            <ExternalLink className="w-3 h-3" /> 이 학생으로 접속 (테스트)
                                        </button>
                                        <button 
                                            onClick={(e) => { e.stopPropagation(); handleDeleteStudent(student.id, student.name); }}
                                            className="text-xs text-red-400 hover:text-red-600 hover:underline flex items-center gap-1"
                                        >
                                            <Trash2 className="w-3 h-3" /> 학생 삭제
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                        )})}
                    </div>
                    </div>

                    {/* Department Overview Panel */}
                    <DepartmentOverview
                        students={students}
                        ministries={ministries}
                        roles={roles}
                        getStudentProgress={getStudentProgress}
                        selectedId={expandedStudentId}
                        onSelect={focusStudent}
                    />

                </div>
            )}


            {activeTab === 'tools' && (
                <div className="space-y-6">
                    {!activeTool ? (
                         <div className="grid grid-cols-2 md:grid-cols-3 gap-6">
                            {/* Education Ministry Tool */}
                            <button 
                                onClick={() => setActiveTool('timetable_editor')}
                                className="bg-white p-8 rounded-2xl shadow-sm border border-gray-100 hover:shadow-md hover:border-indigo-200 transition-all flex flex-col items-center gap-4 group"
                            >
                                <div className="w-16 h-16 bg-indigo-50 rounded-full flex items-center justify-center group-hover:bg-indigo-600 transition-colors">
                                    <Calendar className="w-8 h-8 text-indigo-600 group-hover:text-white transition-colors" />
                                </div>
                                <div className="text-center">
                                    <h3 className="font-bold text-lg text-gray-800">일정 관리자</h3>
                                    <p className="text-gray-400 text-sm mt-1">교육부 권한</p>
                                </div>
                            </button>

                            {/* Placeholders for other tools */}
                            <button 
                                onClick={() => setActiveTool('wiki_manager')}
                                className="bg-white p-8 rounded-2xl shadow-sm border border-gray-100 hover:shadow-md hover:border-indigo-200 transition-all flex flex-col items-center gap-4 group"
                            >
                                <div className="w-16 h-16 bg-indigo-50 rounded-full flex items-center justify-center group-hover:bg-indigo-600 transition-colors">
                                    <BookOpen className="w-8 h-8 text-indigo-600 group-hover:text-white transition-colors" />
                                </div>
                                <div className="text-center">
                                    <h3 className="font-bold text-lg text-gray-800">물어보살 관리자</h3>
                                    <p className="text-gray-400 text-sm mt-1">지식 데이터베이스</p>
                                </div>
                            </button>

                             <button 
                                onClick={() => setActiveTool('job_management')}
                                className="bg-white p-8 rounded-2xl shadow-sm border border-gray-100 hover:shadow-md hover:border-indigo-200 transition-all flex flex-col items-center gap-4 group"
                            >
                                <div className="w-16 h-16 bg-indigo-50 rounded-full flex items-center justify-center group-hover:bg-indigo-600 transition-colors">
                                    <Shield className="w-8 h-8 text-indigo-600 group-hover:text-white transition-colors" />
                                </div>
                                <div className="text-center">
                                    <h3 className="font-bold text-lg text-gray-800">업무 및 부서 관리</h3>
                                    <p className="text-gray-400 text-sm mt-1">부서/역할/할 일 설정</p>
                                </div>
                            </button>

                            <button 
                                onClick={() => setActiveTool('score_shop')}
                                className="bg-white p-8 rounded-2xl shadow-sm border border-gray-100 hover:shadow-md hover:border-amber-200 transition-all flex flex-col items-center gap-4 group"
                            >
                                <div className="w-16 h-16 bg-amber-50 rounded-full flex items-center justify-center group-hover:bg-amber-500 transition-colors">
                                    <Star className="w-8 h-8 text-amber-500 group-hover:text-white transition-colors" />
                                </div>
                                <div className="text-center">
                                    <h3 className="font-bold text-lg text-gray-800">점수 관리</h3>
                                    <p className="text-gray-400 text-sm mt-1">사용처 · 전체 현황</p>
                                </div>
                            </button>

                            <button 
                                onClick={() => setActiveTool('life_note')}
                                className="bg-white p-8 rounded-2xl shadow-sm border border-gray-100 hover:shadow-md hover:border-sky-200 transition-all flex flex-col items-center gap-4 group"
                            >
                                <div className="w-16 h-16 bg-sky-50 rounded-full flex items-center justify-center group-hover:bg-sky-600 transition-colors">
                                    <BookOpen className="w-8 h-8 text-sky-600 group-hover:text-white transition-colors" />
                                </div>
                                <div className="text-center">
                                    <h3 className="font-bold text-lg text-gray-800">과제 점검 (인생노트)</h3>
                                    <p className="text-gray-400 text-sm mt-1">통합 관리 · 교육부 권한</p>
                                </div>
                            </button>

                            <button 
                                onClick={() => setActiveTool('fine_records')}
                                className="bg-white p-8 rounded-2xl shadow-sm border border-gray-100 hover:shadow-md hover:border-yellow-200 transition-all flex flex-col items-center gap-4 group"
                            >
                                <div className="w-16 h-16 bg-yellow-50 rounded-full flex items-center justify-center group-hover:bg-yellow-600 transition-colors">
                                    <BookOpen className="w-8 h-8 text-yellow-600 group-hover:text-white transition-colors" />
                                </div>
                                <div className="text-center">
                                    <h3 className="font-bold text-lg text-gray-800">벌금 기록지</h3>
                                    <p className="text-gray-400 text-sm mt-1">기획재정부 권한</p>
                                </div>
                            </button>

                            <button 
                                onClick={() => setActiveTool('class_budget')}
                                className="bg-white p-8 rounded-2xl shadow-sm border border-gray-100 hover:shadow-md hover:border-emerald-200 transition-all flex flex-col items-center gap-4 group"
                            >
                                <div className="w-16 h-16 bg-emerald-50 rounded-full flex items-center justify-center group-hover:bg-emerald-600 transition-colors">
                                    <BookOpen className="w-8 h-8 text-emerald-600 group-hover:text-white transition-colors" />
                                </div>
                                <div className="text-center">
                                    <h3 className="font-bold text-lg text-gray-800">학급 예산 설정</h3>
                                    <p className="text-gray-400 text-sm mt-1">기획재정부 총 예산</p>
                                </div>
                            </button>

                            <button 
                                onClick={() => setActiveTool('board_game_manager')}
                                className="bg-white p-8 rounded-2xl shadow-sm border border-gray-100 hover:shadow-md hover:border-purple-200 transition-all flex flex-col items-center gap-4 group"
                            >
                                <div className="w-16 h-16 bg-purple-50 rounded-full flex items-center justify-center group-hover:bg-purple-600 transition-colors">
                                    <Gamepad2 className="w-8 h-8 text-purple-600 group-hover:text-white transition-colors" />
                                </div>
                                <div className="text-center">
                                    <h3 className="font-bold text-lg text-gray-800">보드게임 대여장부</h3>
                                    <p className="text-gray-400 text-sm mt-1">문화체육부 관리</p>
                                </div>
                            </button>

                            <button 
                                onClick={() => setActiveTool('petition_board')}
                                className="bg-white p-8 rounded-2xl shadow-sm border border-gray-100 hover:shadow-md hover:border-red-200 transition-all flex flex-col items-center gap-4 group"
                            >
                                <div className="w-16 h-16 bg-red-50 rounded-full flex items-center justify-center group-hover:bg-red-600 transition-colors">
                                    <Scale className="w-8 h-8 text-red-600 group-hover:text-white transition-colors" />
                                </div>
                                <div className="text-center">
                                    <h3 className="font-bold text-lg text-gray-800">국회 관리</h3>
                                    <p className="text-gray-400 text-sm mt-1">청원/설문 관리 권한</p>
                                </div>
                            </button>
                        </div>
                    ) : (
                        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 animate-in fade-in zoom-in-95 duration-200">
                             <div className="flex items-center justify-between mb-6 border-b border-gray-100 pb-4">
                                 <h3 className="text-xl font-bold text-gray-800 flex items-center gap-2">
                                     {activeTool === 'timetable_editor' && <><Calendar className="w-6 h-6 text-indigo-600"/> 일정 관리자</>}
                                     {activeTool === 'wiki_manager' && <><BookOpen className="w-6 h-6 text-indigo-600"/> 물어보살 관리자</>}
                                     {activeTool === 'job_management' && <><Shield className="w-6 h-6 text-indigo-600"/> 업무 관리 (조직도 구성)</>}
                                 {activeTool === 'life_note' && <><BookOpen className="w-6 h-6 text-sky-600"/> 과제 / 수행평가 / 인생노트 점검</>}
                                 {activeTool === 'fine_records' && <><BookOpen className="w-6 h-6 text-yellow-600"/> 벌금 기록지</>}
                                 {activeTool === 'class_budget' && <><BookOpen className="w-6 h-6 text-emerald-600"/> 학급 예산 설정</>}
                                 {activeTool === 'petition_board' && <><Scale className="w-6 h-6 text-red-600"/> 국회 관리 (청원 · 회의 결정 · 설문)</>}
                                 {activeTool === 'board_game_manager' && <><Gamepad2 className="w-6 h-6 text-purple-600"/> 보드게임 대여 관리</>}
                                </h3>
                                <button 
                                    onClick={() => setActiveTool(null)}
                                    className="text-gray-400 hover:text-gray-600 font-bold text-sm"
                                >
                                    ✕ 닫기
                                </button>
                             </div>

                             {activeTool === 'timetable_editor' && (
                                 <ScheduleManager />
                             )}
                             {activeTool === 'wiki_manager' && (
                                 <WikiManager onClose={() => setActiveTool(null)} />
                             )}
                             {activeTool === 'job_management' && (
                                 <JobManagement />
                             )}
                             {activeTool === 'life_note' && (
                                 <div>
                                     <div className="flex gap-2 mb-6 border-b border-gray-100 pb-2">
                                         <button 
                                            onClick={() => setAssignmentTab('life_note')}
                                            className={`px-4 py-2 font-bold text-sm rounded-lg transition-colors ${assignmentTab === 'life_note' ? 'bg-indigo-100 text-indigo-700' : 'text-gray-500 hover:bg-gray-50'}`}
                                         >
                                            일일 인생노트 점검
                                         </button>
                                         <button 
                                            onClick={() => setAssignmentTab('assignment')}
                                            className={`px-4 py-2 font-bold text-sm rounded-lg transition-colors ${assignmentTab === 'assignment' ? 'bg-sky-100 text-sky-700' : 'text-gray-500 hover:bg-gray-50'}`}
                                         >
                                            과제/수행평가 점검
                                         </button>
                                     </div>
                                     {assignmentTab === 'life_note' ? <LifeNoteManager /> : <AssignmentManager />}
                                 </div>
                             )}
                             {activeTool === 'petition_board' && (
                                 <StateCouncil />
                             )}
                             {activeTool === 'score_shop' && (
                                 <ScoreShopAdmin
                                     scoreShop={scoreShop}
                                     scoreTransactions={scoreTransactions}
                                     users={users.filter(u => u.type === 'student')}
                                     addScoreShopItem={addScoreShopItem}
                                     updateScoreShopItem={updateScoreShopItem}
                                     deleteScoreShopItem={deleteScoreShopItem}
                                     getUserScoreSummary={getUserScoreSummary}
                                     ScoreManagerComponent={ScoreManager}
                                 />
                             )}
                             {activeTool === 'fine_records' && (
                                 <FineRecordManager />
                             )}
                             {activeTool === 'class_budget' && (
                                 <ClassBudgetAdmin />
                             )}
                             {activeTool === 'board_game_manager' && (
                                 <BoardGameManager />
                             )}
                        </div>
                    )}
                </div>
            )}
            {activeTab === 'judicial' && (
                <JudicialSystem />
            )}
            {activeTab === 'reports' && (
                <DailyReportsAdmin />
            )}
            {activeTab === 'messages' && (
                <div className="space-y-6">
                    {/* 메시지함 서브 탭: 받은 메시지 우선 */}
                    <div className="max-w-4xl mx-auto flex gap-2 bg-white p-1.5 rounded-2xl shadow-sm border border-gray-100">
                        <button
                            onClick={() => setMessageSubTab('inbox')}
                            className={`flex-1 py-2.5 px-4 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-all ${
                                messageSubTab === 'inbox'
                                    ? 'bg-amber-500 text-white shadow-sm'
                                    : 'text-gray-500 hover:bg-gray-50'
                            }`}
                        >
                            📥 받은 메시지
                            {unreadMessageCount > 0 && (
                                <span className={`text-[11px] font-black px-2 py-0.5 rounded-full ${
                                    messageSubTab === 'inbox' ? 'bg-white text-amber-600' : 'bg-amber-500 text-white'
                                }`}>
                                    안읽음 {unreadMessageCount}
                                </span>
                            )}
                        </button>
                        <button
                            onClick={() => setMessageSubTab('sent')}
                            className={`flex-1 py-2.5 px-4 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-all ${
                                messageSubTab === 'sent'
                                    ? 'bg-purple-600 text-white shadow-sm'
                                    : 'text-gray-500 hover:bg-gray-50'
                            }`}
                        >
                            📤 보낸 내역 / 작성
                            {studentNotices.length > 0 && (
                                <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                                    messageSubTab === 'sent' ? 'bg-white/20 text-white' : 'bg-gray-100 text-gray-500'
                                }`}>
                                    {studentNotices.length}
                                </span>
                            )}
                        </button>
                    </div>

                    {messageSubTab === 'inbox' ? (
                        <MessagesInbox
                            messages={teacherMessages}
                            onDelete={deleteTeacherMessage}
                            readMessageIds={readMessageIds}
                            onMarkRead={markMessageRead}
                            onMarkAllRead={markAllMessagesRead}
                        />
                    ) : (
                        <div className="max-w-4xl mx-auto">
                            <AdminMessageComposer
                                students={students}
                                onSend={addStudentNotice}
                                sentNotices={studentNotices}
                                onDeleteNotice={deleteStudentNotice}
                            />
                        </div>
                    )}
                </div>
            )}
          </div>
        </div>
        {showAdminManual && <AdminManual onClose={() => setShowAdminManual(false)} />}
    </div>
  );
};


// =====================
// ADMIN MESSAGE COMPOSER
// =====================
const AdminMessageComposer = ({ students, onSend, sentNotices, onDeleteNotice }) => {
    const [selectedIds, setSelectedIds] = useState([]);
    const [content, setContent] = useState('');
    const [sending, setSending] = useState(false);
    const [sent, setSent] = useState(false);

    const toggleStudent = (id) => {
        setSelectedIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
    };
    const toggleAll = () => {
        setSelectedIds(selectedIds.length === students.length ? [] : students.map(s => s.id));
    };

    const handleSend = async () => {
        if (!content.trim() || selectedIds.length === 0) return;
        setSending(true);
        await onSend({ content: content.trim(), recipientIds: selectedIds });
        setContent('');
        setSelectedIds([]);
        setSending(false);
        setSent(true);
        setTimeout(() => setSent(false), 3000);
    };

    const myNotices = sentNotices; // show all sent by admin

    return (
        <div className="space-y-6">
            {/* Compose Panel */}
            <div className="bg-white rounded-2xl p-6 shadow-sm border border-purple-100">
                <div className="flex items-center gap-3 mb-5">
                    <div className="w-10 h-10 bg-purple-100 rounded-full flex items-center justify-center">
                        <BellRing className="w-5 h-5 text-purple-600" />
                    </div>
                    <div>
                        <h2 className="text-xl font-bold text-gray-800">선생님 메시지 보내기</h2>
                        <p className="text-sm text-gray-500">학생 알림장에 즉시 전달됩니다.</p>
                    </div>
                </div>

                {/* Student selector */}
                <div className="mb-4">
                    <div className="flex items-center justify-between mb-2">
                        <label className="text-sm font-bold text-gray-600">받는 학생 선택</label>
                        <button onClick={toggleAll} className="text-xs text-purple-600 font-bold hover:underline">
                            {selectedIds.length === students.length ? '전체 해제' : '전체 선택'}
                        </button>
                    </div>
                    <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2 max-h-40 overflow-y-auto p-1">
                        {students.map(s => (
                            <label key={s.id}
                                className={`flex items-center gap-1.5 px-2 py-1.5 rounded-xl border cursor-pointer text-xs font-bold transition-all select-none ${selectedIds.includes(s.id) ? 'bg-purple-100 border-purple-400 text-purple-800' : 'bg-gray-50 border-gray-200 text-gray-500 hover:border-purple-200'}`}
                            >
                                <input type="checkbox" className="sr-only" checked={selectedIds.includes(s.id)} onChange={() => toggleStudent(s.id)} />
                                {s.name}
                            </label>
                        ))}
                    </div>
                    {selectedIds.length > 0 && (
                        <p className="text-xs text-purple-600 font-bold mt-1.5">
                            {selectedIds.length}명 선택됨
                        </p>
                    )}
                </div>

                {/* Message textarea */}
                <textarea
                    className="w-full px-4 py-3 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-purple-400 resize-none text-sm"
                    rows={3}
                    placeholder="학생들에게 전달할 메시지를 입력하세요..."
                    value={content}
                    onChange={e => setContent(e.target.value)}
                />

                <div className="flex items-center justify-between mt-3">
                    {sent && <span className="text-green-600 text-sm font-bold">✅ 전송 완료!</span>}
                    <div className="ml-auto">
                        <button
                            onClick={handleSend}
                            disabled={sending || !content.trim() || selectedIds.length === 0}
                            className="flex items-center gap-2 bg-purple-600 text-white px-5 py-2.5 rounded-xl font-bold text-sm hover:bg-purple-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors shadow-sm"
                        >
                            <BellRing className="w-4 h-4" />
                            {sending ? '전송 중...' : '메시지 전송'}
                        </button>
                    </div>
                </div>
            </div>

            {/* Sent History - always visible */}
            <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
                <div className="flex items-center justify-between mb-4">
                    <h3 className="text-base font-bold text-gray-700 flex items-center gap-2">
                        <BellRing className="w-4 h-4 text-purple-400" /> 전송 내역
                        {myNotices.length > 0 && <span className="bg-purple-100 text-purple-700 text-xs font-bold px-2 py-0.5 rounded-full">{myNotices.length}건</span>}
                    </h3>
                </div>
                {myNotices.length === 0 ? (
                    <div className="text-center py-10 text-gray-400">
                        <BellRing className="w-10 h-10 mx-auto mb-2 opacity-20" />
                        <p className="text-sm font-bold">전송된 메시지가 없습니다.</p>
                    </div>
                ) : (
                    <div className="space-y-3">
                        {myNotices.map(notice => {
                            const recipientNames = notice.recipientIds?.map(id => students.find(s => s.id === id)?.name).filter(Boolean);
                            const readCount = notice.readBy?.length || 0;
                            const totalCount = notice.recipientIds?.length || 0;
                            return (
                                <div key={notice.id} className="bg-purple-50 border border-purple-100 rounded-xl p-4">
                                    <p className="text-sm font-bold text-gray-800 whitespace-pre-wrap mb-3">{notice.content}</p>
                                    <div className="flex flex-wrap gap-1 mb-3">
                                        {recipientNames?.map((name, i) => {
                                            const rid = notice.recipientIds?.[notice.recipientIds?.findIndex((id) => students.find(s => s.id === id)?.name === name)];
                                            const isRead = notice.readBy?.includes(rid);
                                            return (
                                                <span key={name + i} className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${isRead ? 'bg-green-100 text-green-700' : 'bg-gray-200 text-gray-500'}`}>
                                                    {isRead ? '✓ ' : ''}{name}
                                                </span>
                                            );
                                        })}
                                    </div>
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-3">
                                            <span className="text-xs text-gray-400">{new Date(notice.timestamp).toLocaleString('ko-KR')}</span>
                                            <span className="text-xs font-bold text-purple-600">{readCount}/{totalCount}명 확인</span>
                                        </div>
                                        <button
                                            onClick={() => { if (window.confirm(`"${notice.content.slice(0, 20)}..." 메시지를 취소(삭제)하시겠습니까?\n아직 확인하지 않은 학생 알림장에서도 사라집니다.`)) onDeleteNotice(notice.id); }}
                                            className="flex items-center gap-1.5 text-xs font-bold text-red-400 hover:text-red-600 hover:bg-red-50 px-3 py-1.5 rounded-lg transition-colors border border-red-100 hover:border-red-300"
                                        >
                                            <Trash2 className="w-3.5 h-3.5" /> 전송 취소
                                        </button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        </div>
    );
};

// =====================
// MESSAGES INBOX COMPONENT
// =====================
const MessagesInbox = ({ messages, onDelete, readMessageIds = [], onMarkRead, onMarkAllRead }) => {
    const unreadCount = messages.filter(m => !readMessageIds.includes(m.id)).length;

    const [isExporting, setIsExporting] = useState(false);
    const [exportedUrl, setExportedUrl] = useState(null);
    const tokenClientRef = useRef(null);
    const gapiReadyRef = useRef(false);

    const initGapi = useCallback(() => new Promise((resolve) => {
        if (gapiReadyRef.current) return resolve();
        window.gapi.load('client', async () => {
            await window.gapi.client.init({ discoveryDocs: ['https://sheets.googleapis.com/$discovery/rest?version=v4'] });
            gapiReadyRef.current = true;
            resolve();
        });
    }), []);

    const exportToSheets = useCallback(async () => {
        if (!messages.length) { alert('전달된 메시지가 없습니다.'); return; }
        setIsExporting(true);
        try {
            await initGapi();
            const getToken = () => new Promise((resolve, reject) => {
                if (!tokenClientRef.current) {
                    tokenClientRef.current = window.google.accounts.oauth2.initTokenClient({
                        client_id: GOOGLE_CLIENT_ID, scope: GOOGLE_SHEETS_SCOPE,
                        callback: (resp) => { if (resp.error) reject(resp); else resolve(resp); },
                    });
                }
                tokenClientRef.current.requestAccessToken({ prompt: '' });
            });
            await getToken();

            const header = ['번호', '날짜', '작성자', '내용'];
            const rows = messages.map((m, i) => [i + 1, m.date || '', m.authorName || '', m.content || '']);

            const configRef = doc(db, 'settings', 'messagesSheetConfig');
            const configSnap = await getDoc(configRef);
            let spreadsheetId = configSnap.exists() ? configSnap.data().spreadsheetId : null;
            let spreadsheetUrl;

            if (spreadsheetId) {
                try {
                    const meta = await window.gapi.client.sheets.spreadsheets.get({ spreadsheetId });
                    spreadsheetUrl = meta.result.spreadsheetUrl;
                    await window.gapi.client.sheets.spreadsheets.values.clear({ spreadsheetId, range: '학생 전달 메시지' });
                } catch { spreadsheetId = null; }
            }

            if (!spreadsheetId) {
                const resp = await window.gapi.client.sheets.spreadsheets.create({
                    properties: { title: '📢 학생 전달 메시지함' },
                    sheets: [{ properties: { title: '학생 전달 메시지' } }],
                });
                spreadsheetId = resp.result.spreadsheetId;
                spreadsheetUrl = resp.result.spreadsheetUrl;
                const sheetId = resp.result.sheets[0].properties.sheetId;
                await setDoc(configRef, { spreadsheetId, spreadsheetUrl });
                await window.gapi.client.sheets.spreadsheets.batchUpdate({ spreadsheetId, resource: { requests: [
                    { repeatCell: { range: { sheetId, startRowIndex: 0, endRowIndex: 1 }, cell: { userEnteredFormat: { textFormat: { bold: true, foregroundColor: { red: 1, green: 1, blue: 1 } }, backgroundColor: { red: 0.95, green: 0.6, blue: 0.07 }, horizontalAlignment: 'CENTER' } }, fields: 'userEnteredFormat(textFormat,backgroundColor,horizontalAlignment)' } },
                    { repeatCell: { range: { sheetId, startRowIndex: 0, endRowIndex: rows.length + 1 }, cell: { userEnteredFormat: { wrapStrategy: 'WRAP' } }, fields: 'userEnteredFormat(wrapStrategy)' } },
                    { autoResizeDimensions: { dimensions: { sheetId, dimension: 'COLUMNS', startIndex: 0, endIndex: 3 } } },
                    { updateDimensionProperties: { range: { sheetId, dimension: 'COLUMNS', startIndex: 3, endIndex: 4 }, properties: { pixelSize: 400 }, fields: 'pixelSize' } },
                ]}});
            }

            await window.gapi.client.sheets.spreadsheets.values.update({
                spreadsheetId, range: '학생 전달 메시지!A1', valueInputOption: 'RAW',
                resource: { values: [header, ...rows] },
            });
            setExportedUrl(spreadsheetUrl);
        } catch (err) {
            console.error(err);
            alert(`내보내기 실패: ${err.message || JSON.stringify(err)}`);
        } finally { setIsExporting(false); }
    }, [messages, initGapi]);

    return (
        <div className="max-w-4xl mx-auto space-y-4">
            <div className="bg-white rounded-2xl p-6 shadow-sm border border-amber-100 flex items-center justify-between">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-amber-100 rounded-full flex items-center justify-center">
                        <BellRing className="w-5 h-5 text-amber-600" />
                    </div>
                    <div>
                        <h2 className="text-xl font-bold text-gray-800">학생 전달 메시지함</h2>
                        <p className="text-sm text-gray-500">학생들이 선생님께 꼭 전달하고 싶은 내용을 모아서 보여줍니다.</p>
                    </div>
                </div>
                <div className="flex items-center gap-2">
                    {unreadCount > 0 && onMarkAllRead && (
                        <button onClick={onMarkAllRead}
                            className="bg-amber-50 text-amber-700 border border-amber-200 px-3 py-2 rounded-xl font-bold text-xs hover:bg-amber-100 transition-colors">
                            모두 읽음 ({unreadCount})
                        </button>
                    )}
                    <button onClick={exportToSheets} disabled={isExporting}
                        className="flex items-center gap-2 bg-emerald-600 text-white px-4 py-2 rounded-xl font-bold text-sm hover:bg-emerald-700 disabled:opacity-50 transition-colors shadow-sm">
                        {isExporting ? <><Loader2 className="w-4 h-4 animate-spin" /> 내보내는 중...</> : <><Sheet className="w-4 h-4" /> 구글 시트</>}
                    </button>
                </div>
            </div>

            {exportedUrl && (
                <div className="flex items-center justify-between gap-3 bg-emerald-50 border border-emerald-200 rounded-2xl px-5 py-4 shadow-sm">
                    <div className="flex items-center gap-3">
                        <Sheet className="w-5 h-5 text-emerald-600 shrink-0" />
                        <span className="text-emerald-800 font-bold text-sm">구글 시트가 업데이트되었습니다!</span>
                    </div>
                    <div className="flex items-center gap-2">
                        <a href={exportedUrl} target="_blank" rel="noopener noreferrer"
                            className="flex items-center gap-1.5 bg-emerald-600 text-white px-4 py-2 rounded-xl font-bold text-sm hover:bg-emerald-700 transition-colors shadow">
                            <ExternalLink className="w-4 h-4" /> 시트 열기
                        </a>
                        <button onClick={() => setExportedUrl(null)} className="p-2 text-emerald-400 hover:text-emerald-600 hover:bg-emerald-100 rounded-lg transition-colors"><X className="w-4 h-4" /></button>
                    </div>
                </div>
            )}

            {messages.length === 0 ? (
                <div className="bg-white rounded-2xl p-12 shadow-sm border border-dashed border-gray-200 text-center text-gray-400">
                    <BellRing className="w-12 h-12 mx-auto mb-3 opacity-30" />
                    <p className="font-bold">전달된 메시지가 없습니다.</p>
                    <p className="text-sm mt-1">학생들이 메시지를 보내면 여기에 표시됩니다.</p>
                </div>
            ) : (
                <div className="space-y-3">
                    {messages.map((msg) => {
                        const isUnread = !readMessageIds.includes(msg.id);
                        return (
                        <div key={msg.id} onClick={() => isUnread && onMarkRead && onMarkRead(msg.id)}
                            className={`bg-white rounded-2xl p-5 shadow-sm border transition-all ${isUnread ? 'border-amber-400 ring-2 ring-amber-100 cursor-pointer' : 'border-amber-100 hover:border-amber-300'}`}>
                            <div className="flex items-start justify-between gap-3">
                                <div className="flex-1">
                                    <div className="flex items-center gap-2 mb-2 flex-wrap">
                                        {isUnread && <span className="text-[10px] font-black bg-amber-500 text-white px-2 py-0.5 rounded-full">NEW</span>}
                                        <div className="w-7 h-7 bg-amber-100 rounded-full flex items-center justify-center text-xs font-bold text-amber-700">
                                            {msg.authorName?.[0] || '?'}
                                        </div>
                                        <span className="font-bold text-gray-800">{msg.authorName}</span>
                                        <span className="text-xs text-gray-400 bg-gray-100 px-2 py-0.5 rounded">{msg.date}</span>
                                        <span className="text-xs text-gray-400">{new Date(msg.timestamp).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })}</span>
                                    </div>
                                    <p className="text-gray-700 leading-relaxed whitespace-pre-wrap">{msg.content}</p>
                                </div>
                                <button onClick={(e) => { e.stopPropagation(); if (window.confirm('이 메시지를 삭제하시겠습니까?')) onDelete(msg.id); }}
                                    className="p-2 text-gray-300 hover:text-red-400 hover:bg-red-50 rounded-lg transition-colors flex-shrink-0">
                                    <Trash2 className="w-4 h-4" />
                                </button>
                            </div>
                        </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
};
// 관리자 전용: 점수 사용처 관리 + 전체 학생 점수 현황
const ScoreShopAdmin = ({ scoreShop, scoreTransactions, users, addScoreShopItem, updateScoreShopItem, deleteScoreShopItem, getUserScoreSummary, ScoreManagerComponent }) => {
    const [tab, setTab] = useState('shop'); // 'shop' | 'scores'
    const [editingItem, setEditingItem] = useState(null); // null | { id?, name, cost, description }
    const [form, setForm] = useState({ name: '', cost: '', description: '' });
    const [saving, setSaving] = useState(false);

    const openNew = () => { setEditingItem({ isNew: true }); setForm({ name: '', cost: '', description: '' }); };
    const openEdit = (item) => { setEditingItem(item); setForm({ name: item.name, cost: String(item.cost), description: item.description || '' }); };

    const handleSave = async () => {
        const cost = parseInt(form.cost, 10);
        if (!form.name.trim() || isNaN(cost) || cost <= 0) { alert('사용처 이름과 점수(양수)를 입력해주세요.'); return; }
        setSaving(true);
        try {
            if (editingItem.isNew) {
                await addScoreShopItem({ name: form.name.trim(), cost, description: form.description.trim() });
            } else {
                await updateScoreShopItem(editingItem.id, { name: form.name.trim(), cost, description: form.description.trim() });
            }
            setEditingItem(null);
        } finally { setSaving(false); }
    };

    const handleDelete = async (item) => {
        if (!window.confirm(`"${item.name}" 사용처를 삭제하시겠습니까?`)) return;
        await deleteScoreShopItem(item.id);
    };

    const getCreditGradeLabel = (grade) => grade > 0 ? `등급 ${grade}` : '등급 없음';
    const getCreditColor = (grade) => {
        if (grade >= 10) return 'bg-yellow-100 text-yellow-700';
        if (grade >= 7)  return 'bg-emerald-100 text-emerald-700';
        if (grade >= 4)  return 'bg-blue-100 text-blue-700';
        if (grade >= 1)  return 'bg-gray-100 text-gray-600';
        return 'bg-gray-50 text-gray-400';
    };

    return (
        <div className="space-y-6">
            {/* 탭 */}
            <div className="flex gap-2 border-b border-gray-100 pb-1">
                {[['shop', '점수 사용처 관리'], ['scores', '학생 점수 현황'], ['grant', '점수 부여 관리']].map(([id, label]) => (
                    <button key={id} onClick={() => setTab(id)}
                        className={`px-4 py-2 rounded-lg font-bold text-sm transition-colors ${tab === id ? 'bg-amber-100 text-amber-700' : 'text-gray-400 hover:text-gray-600'}`}
                    >{label}</button>
                ))}
            </div>

            {/* 사용처 관리 탭 */}
            {tab === 'shop' && (
                <div className="space-y-4">
                    <div className="flex justify-between items-center">
                        <h3 className="font-bold text-gray-700">점수 사용처 목록</h3>
                        <button onClick={openNew} className="flex items-center gap-1 bg-amber-500 text-white px-3 py-2 rounded-xl text-sm font-bold hover:bg-amber-600 transition-colors">
                            <Plus className="w-4 h-4" /> 사용처 추가
                        </button>
                    </div>

                    {scoreShop.length === 0 ? (
                        <div className="text-center py-12 text-gray-400 bg-gray-50 rounded-2xl border border-dashed border-gray-200">
                            <Star className="w-10 h-10 mx-auto mb-2 opacity-30" />
                            <p>등록된 사용처가 없습니다.</p>
                        </div>
                    ) : (
                        <div className="space-y-2">
                            {scoreShop.map(item => (
                                <div key={item.id} className="flex items-center gap-3 bg-gray-50 rounded-xl px-4 py-3 border border-gray-100">
                                    <div className="flex-1">
                                        <span className="font-bold text-gray-800">{item.name}</span>
                                        {item.description && <span className="text-sm text-gray-500 ml-2">{item.description}</span>}
                                    </div>
                                    <span className="font-bold text-amber-600">{item.cost}점</span>
                                    <button onClick={() => openEdit(item)} className="p-1.5 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors">
                                        <Edit2 className="w-4 h-4" />
                                    </button>
                                    <button onClick={() => handleDelete(item)} className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors">
                                        <Trash2 className="w-4 h-4" />
                                    </button>
                                </div>
                            ))}
                        </div>
                    )}

                    {/* 추가/수정 폼 */}
                    {editingItem && (
                        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 space-y-3">
                            <h4 className="font-bold text-amber-800">{editingItem.isNew ? '새 사용처 추가' : '사용처 수정'}</h4>
                            <input value={form.name} onChange={e => setForm(f => ({...f, name: e.target.value}))}
                                placeholder="사용처 이름 (ex: 자유시간 5분)"
                                className="w-full px-3 py-2 rounded-xl border border-amber-200 outline-none focus:ring-2 focus:ring-amber-400 text-sm" />
                            <input type="number" value={form.cost} onChange={e => setForm(f => ({...f, cost: e.target.value}))}
                                placeholder="필요 점수"
                                className="w-full px-3 py-2 rounded-xl border border-amber-200 outline-none focus:ring-2 focus:ring-amber-400 text-sm" />
                            <input value={form.description} onChange={e => setForm(f => ({...f, description: e.target.value}))}
                                placeholder="설명 (선택)"
                                className="w-full px-3 py-2 rounded-xl border border-amber-200 outline-none focus:ring-2 focus:ring-amber-400 text-sm" />
                            <div className="flex gap-2">
                                <button onClick={() => setEditingItem(null)} className="flex-1 py-2 bg-white border border-gray-200 text-gray-600 rounded-xl font-bold text-sm">취소</button>
                                <button onClick={handleSave} disabled={saving} className="flex-1 py-2 bg-amber-500 text-white rounded-xl font-bold text-sm hover:bg-amber-600 disabled:opacity-50">
                                    {saving ? '저장 중...' : '저장'}
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            )}

            {/* 학생 점수 현황 탭 */}
            {tab === 'scores' && (
                <div>
                    <h3 className="font-bold text-gray-700 mb-4">전체 학생 점수 현황</h3>
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm border-separate border-spacing-y-1">
                            <thead>
                                <tr className="text-xs text-gray-400 font-bold uppercase">
                                    <th className="text-left px-4 py-2">학생</th>
                                    <th className="text-right px-4 py-2">현재 점수</th>
                                    <th className="text-right px-4 py-2">누적 점수</th>
                                    <th className="text-center px-4 py-2">신용등급</th>
                                    <th className="text-right px-4 py-2">거래 횟수</th>
                                </tr>
                            </thead>
                            <tbody>
                                {users.map(student => {
                                    const { currentScore, accumulatedScore, creditGrade } = getUserScoreSummary(student.id);
                                    const txnCount = scoreTransactions.filter(t => t.userId === student.id).length;
                                    return (
                                        <tr key={student.id} className="bg-white rounded-xl hover:bg-gray-50 transition-colors">
                                            <td className="px-4 py-3 font-bold text-gray-800 rounded-l-xl">{student.name}</td>
                                            <td className={`px-4 py-3 text-right font-bold ${currentScore < 0 ? 'text-red-500' : 'text-indigo-600'}`}>{currentScore}점</td>
                                            <td className="px-4 py-3 text-right font-bold text-emerald-600">{accumulatedScore}점</td>
                                            <td className="px-4 py-3 text-center">
                                                <span className={`text-xs font-bold px-2 py-1 rounded-full ${getCreditColor(creditGrade)}`}>
                                                    {getCreditGradeLabel(creditGrade)}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3 text-right text-gray-400 rounded-r-xl">{txnCount}건</td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* 점수 부여 관리 탭 */}
            {tab === 'grant' && (
                <ScoreManagerComponent />
            )}
        </div>
    );
};

export default AdminDashboard;
