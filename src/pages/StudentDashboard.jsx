import React, { useContext, useState } from 'react';
import { AppContext } from '../context/AppContext';
import { Navigate } from 'react-router-dom';
import { generateStudyTips, isAIConfigured } from '../services/aiService';

export default function StudentDashboard() {
  const { currentUser, assignments, submissions, submitAssignment, classes, loading, geminiKey } = useContext(AppContext);
  const [uploadingForAssignId, setUploadingForAssignId] = useState(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [showToast, setShowToast] = useState(false);

  // AI Study Companion States
  const [activeAIAssignment, setActiveAIAssignment] = useState(null);
  const [aiTips, setAiTips] = useState('');
  const [loadingTips, setLoadingTips] = useState(false);
  const [showAICompanion, setShowAICompanion] = useState(false);

  // Auth Protection
  if (!currentUser) return <Navigate to="/login?role=student" replace />;
  if (currentUser.role !== 'student') return <Navigate to="/teacher" replace />;

  const handleGetStudyTips = async (assign) => {
    if (!isAIConfigured(geminiKey)) {
      alert("Please configure your Gemini API Key first by clicking the robot icon in the top navigation bar!");
      return;
    }

    setActiveAIAssignment(assign);
    setShowAICompanion(true);
    setLoadingTips(true);
    setAiTips('');

    try {
      const tips = await generateStudyTips(assign.title, assign.description, geminiKey);
      setAiTips(tips);
    } catch (err) {
      setAiTips("Failed to load study companion: " + err.message);
    } finally {
      setLoadingTips(false);
    }
  };

  // Helper: Get Class Code & Name by Class ID
  const getClassInfo = (classId) => {
    const cls = classes.find(c => c.id === classId);
    return cls ? `${cls.code}: ${cls.name}` : 'General Academic';
  };

  // Helper: Check if student has submitted an assignment
  const getStudentSubmission = (assignId) => {
    return submissions.find(s => s.assignment_id === assignId && s.student_id === currentUser.id);
  };

  // Split assignments into Pending & Completed
  const pendingAssignments = [];
  const completedAssignments = [];

  assignments.forEach(assign => {
    const sub = getStudentSubmission(assign.id);
    if (sub && (sub.grade !== null || sub.submitted_at)) {
      completedAssignments.push({ ...assign, submission: sub });
    } else {
      pendingAssignments.push(assign);
    }
  });

  // Handle Real File Upload submission
  const handleUploadSubmit = async (e) => {
    e.preventDefault();
    if (!selectedFile) {
      setUploadError('Please select a file to upload.');
      return;
    }

    setUploadError('');
    setUploadingFile(true);
    try {
      await submitAssignment(uploadingForAssignId, selectedFile);
      setUploadingForAssignId(null);
      setSelectedFile(null);
      setShowToast(true);
      setTimeout(() => setShowToast(false), 3000);
    } catch (err) {
      setUploadError(err?.message || 'File upload failed. Please try again.');
    } finally {
      setUploadingFile(false);
    }
  };

  const getPriorityBadge = (dueDateStr) => {
    const dueDate = new Date(dueDateStr);
    const msDiff = dueDate - Date.now();
    const hoursDiff = msDiff / (1000 * 60 * 60);

    if (hoursDiff > 0 && hoursDiff < 36) {
      return (
        <span className="bg-error-container text-on-error-container px-2 py-0.5 rounded font-bold text-[10px] uppercase tracking-wider">
          High Priority
        </span>
      );
    }
    return null;
  };

  const formatDueDate = (dateStr) => {
    const date = new Date(dateStr);
    const now = new Date();
    
    // Check if due tomorrow
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    
    if (date.toDateString() === tomorrow.toDateString()) {
      return `Due tomorrow, ${date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    }
    
    return `Due ${date.toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}`;
  };

  return (
    <div className="fade-in-up w-full max-w-7xl mx-auto px-container-padding py-stack-md space-y-stack-lg pb-24 md:pb-12">
      
      {/* Toast Notification */}
      {showToast && (
        <div className="fixed bottom-20 md:bottom-10 right-10 bg-secondary text-white px-5 py-3 rounded-xl flex items-center gap-3 shadow-lg z-50 animate-bounce">
          <span className="material-symbols-outlined">check_circle</span>
          <span className="text-xs font-bold">Assignment submitted successfully!</span>
        </div>
      )}

      {/* Header Welcome Section */}
      <section className="space-y-1">
        <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg font-extrabold text-chocolate">
          Good Morning, {currentUser.full_name}
        </h1>
        <p className="font-body text-sm text-on-surface-variant">
          You have <span className="font-bold text-rust">{pendingAssignments.length}</span> pending tasks due this week. Stay focused!
        </p>
      </section>

      {/* Pending Assignments Section */}
      <section className="space-y-stack-md">
        <div className="flex items-center justify-between">
          <h2 className="font-headline text-headline-md font-bold text-chocolate">Pending Assignments</h2>
          <span className="text-xs font-bold px-3 py-1 bg-primary-container text-on-primary-container rounded-full">
            {pendingAssignments.length} Tasks
          </span>
        </div>

        {pendingAssignments.length === 0 ? (
          <div className="border border-dashed border-outline-variant/50 rounded-xl p-8 text-center bg-surface-container-low/30">
            <span className="material-symbols-outlined text-4xl text-outline mb-2">task_alt</span>
            <p className="text-sm font-bold text-chocolate">All caught up!</p>
            <p className="text-xs text-on-surface-variant">You have no pending assignments right now.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-stack-md">
            {pendingAssignments.map(assign => (
              <div 
                key={assign.id}
                className="bg-surface-container-lowest border border-primary/10 rounded-xl p-5 shadow-sm card-hover flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex justify-between items-start gap-4">
                    <div className="space-y-1">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-outline">
                        {getClassInfo(assign.class_id)}
                      </p>
                      <h3 className="font-headline text-lg font-bold text-chocolate">
                        {assign.title}
                      </h3>
                    </div>
                    {getPriorityBadge(assign.due_date)}
                  </div>
                  <p className="text-xs text-on-surface-variant leading-relaxed line-clamp-3">
                    {assign.description}
                  </p>
                  <div className="flex items-center text-on-surface-variant gap-1.5 text-xs font-semibold">
                    <span className="material-symbols-outlined text-base">calendar_today</span>
                    <span>{formatDueDate(assign.due_date)}</span>
                  </div>
                </div>

                <div className="flex gap-2 mt-2">
                  <button 
                    onClick={() => setUploadingForAssignId(assign.id)}
                    className="flex-1 bg-primary-container hover:bg-[#c9751e]/15 text-primary hover:text-rust py-2.5 rounded-lg font-bold text-xs flex items-center justify-center gap-2 border border-primary/20 transition-all"
                  >
                    <span className="material-symbols-outlined text-sm">upload_file</span>
                    Submit Work
                  </button>
                  <button 
                    onClick={() => handleGetStudyTips(assign)}
                    className="px-3 bg-rust/5 hover:bg-rust/10 border border-rust/10 text-rust py-2.5 rounded-lg font-bold text-xs flex items-center justify-center gap-1.5 transition-all"
                    title="Get AI study guidelines"
                  >
                    <span className="material-symbols-outlined text-sm">smart_toy</span>
                    AI Help
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Completed Assignments Section */}
      <section className="space-y-stack-md">
        <h2 className="font-headline text-headline-md font-bold text-chocolate">Recently Completed</h2>
        
        {completedAssignments.length === 0 ? (
          <p className="text-xs text-outline italic">No completed tasks yet. Submit assignments above to see your history.</p>
        ) : (
          <div className="space-y-stack-sm">
            {completedAssignments.map(assign => (
              <div 
                key={assign.id}
                className="bg-surface-container border border-outline-variant/30 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 opacity-95"
              >
                <div className="space-y-1">
                  <div className="flex items-center flex-wrap gap-2">
                    <h3 className="font-headline text-sm font-bold text-chocolate">
                      {assign.title}
                    </h3>
                    <span className="bg-secondary-container text-on-secondary-container px-2 py-0.5 rounded-full text-[10px] font-bold flex items-center gap-1">
                      <span className="material-symbols-outlined text-xs">check_circle</span>
                      Submitted
                    </span>
                  </div>
                  <p className="text-xs text-outline font-medium">
                    File:{' '}
                    {assign.submission.file_url ? (
                      <a
                        href={assign.submission.file_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline italic text-rust hover:text-primary"
                      >
                        {assign.submission.file_name}
                      </a>
                    ) : (
                      <span className="underline italic">{assign.submission.file_name}</span>
                    )}
                    {' '}&bull; Submitted {new Date(assign.submission.submitted_at).toLocaleDateString()}
                  </p>
                  
                  {assign.submission.feedback && (
                    <p className="text-xs font-medium text-on-surface-variant italic pl-3 border-l-2 border-outline-variant/55 mt-1.5">
                      "{assign.submission.feedback}"
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between md:justify-end gap-6 border-t md:border-t-0 pt-3 md:pt-0 border-outline-variant/20">
                  <div className="text-right">
                    <p className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider">Grade</p>
                    <p className="font-headline text-lg font-bold text-secondary">
                      {assign.submission.grade !== null ? `${assign.submission.grade}/${assign.max_points}` : 'Pending Grading'}
                    </p>
                  </div>
                  {assign.submission.file_url ? (
                    <a
                      href={assign.submission.file_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Open submitted file"
                      className="p-2 text-rust hover:text-primary transition-colors cursor-pointer"
                    >
                      <span className="material-symbols-outlined">open_in_new</span>
                    </a>
                  ) : (
                    <div className="p-2 text-outline-variant" title="Demo file metadata only">
                      <span className="material-symbols-outlined">description</span>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Real File Upload Modal Dialog */}
      {uploadingForAssignId && (
        <div className="fixed inset-0 bg-black/45 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-6 w-full max-w-md shadow-2xl animate-in fade-in zoom-in-95 duration-200">
            <h3 className="font-headline text-lg font-bold text-chocolate mb-2 flex items-center gap-2">
              <span className="material-symbols-outlined text-rust">cloud_upload</span>
              Submit Assignment File
            </h3>
            <p className="text-xs text-on-surface-variant mb-4">
              Choose a document, code file, or PDF from your device to upload to Supabase Storage.
            </p>
            
            {uploadError && (
              <div className="mb-3 p-2.5 bg-error-container text-on-error-container rounded-lg text-xs font-semibold">
                {uploadError}
              </div>
            )}

            <form onSubmit={handleUploadSubmit} className="space-y-4">
              <label
                htmlFor="assignmentFile"
                className="flex flex-col items-center justify-center border-2 border-dashed border-outline/40 hover:border-rust rounded-xl p-6 bg-white cursor-pointer transition-colors text-center"
              >
                <span className="material-symbols-outlined text-3xl text-rust mb-2">upload_file</span>
                {selectedFile ? (
                  <div className="space-y-1">
                    <p className="text-xs font-bold text-chocolate break-all">{selectedFile.name}</p>
                    <p className="text-[11px] text-outline">
                      {(selectedFile.size / 1024).toFixed(1)} KB &bull; Click to change
                    </p>
                  </div>
                ) : (
                  <div className="space-y-1">
                    <p className="text-xs font-bold text-chocolate">Click to select a file</p>
                    <p className="text-[11px] text-outline">PDF, DOCX, TXT, MD, ZIP, or source code</p>
                  </div>
                )}
                <input 
                  type="file" 
                  id="assignmentFile"
                  accept=".pdf,.doc,.docx,.txt,.md,.zip,.c,.cpp,.py,.js,.jsx,.png,.jpg,.jpeg"
                  onChange={(e) => {
                    setSelectedFile(e.target.files?.[0] || null);
                    setUploadError('');
                  }}
                  className="hidden"
                />
              </label>

              <div className="flex gap-3 justify-end pt-2">
                <button 
                  type="button" 
                  disabled={uploadingFile}
                  onClick={() => {
                    setUploadingForAssignId(null);
                    setSelectedFile(null);
                    setUploadError('');
                  }}
                  className="px-4 py-2 text-xs font-bold text-on-surface-variant hover:bg-surface-container rounded-lg"
                >
                  Cancel
                </button>
                <button 
                  type="submit"
                  disabled={uploadingFile || !selectedFile}
                  className="px-4 py-2 text-xs font-bold bg-rust hover:bg-primary disabled:opacity-50 text-white rounded-lg shadow-sm flex items-center gap-1.5"
                >
                  {uploadingFile ? 'Uploading...' : 'Upload & Submit'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* AI Study Companion Modal */}
      {showAICompanion && activeAIAssignment && (
        <div className="fixed inset-0 bg-black/45 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-6 w-full max-w-2xl max-h-[85vh] overflow-y-auto shadow-2xl flex flex-col justify-between animate-in fade-in zoom-in-95 duration-200">
            <div>
              <div className="flex justify-between items-start mb-4 border-b border-outline-variant/30 pb-3">
                <div>
                  <h3 className="font-headline text-lg font-bold text-chocolate flex items-center gap-2">
                    <span className="material-symbols-outlined text-rust">psychology</span>
                    AI Study Companion
                  </h3>
                  <p className="text-xs text-outline font-bold uppercase mt-0.5 animate-pulse">
                    For: {activeAIAssignment.title}
                  </p>
                </div>
                <button 
                  onClick={() => setShowAICompanion(false)}
                  className="p-1 hover:bg-surface-container rounded-full text-on-surface-variant hover:text-chocolate transition-colors"
                >
                  <span className="material-symbols-outlined text-lg">close</span>
                </button>
              </div>

              {loadingTips ? (
                <div className="py-16 flex flex-col items-center justify-center gap-3">
                  <div className="w-8 h-8 border-4 border-rust/30 border-t-rust rounded-full animate-spin"></div>
                  <p className="text-xs font-bold text-chocolate animate-pulse">Consulting AI Tutor...</p>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="p-3 bg-surface-container-low rounded-lg border border-outline-variant/20">
                    <h4 className="text-xs font-bold text-chocolate mb-1 uppercase tracking-wider">Assignment Goals</h4>
                    <p className="text-xs text-on-surface-variant leading-relaxed">
                      {activeAIAssignment.description}
                    </p>
                  </div>
                  
                  <div className="p-4 bg-[#FAF9F5] border border-outline-variant/40 rounded-xl">
                    <h4 className="text-xs font-bold text-rust mb-2 flex items-center gap-1.5 uppercase tracking-wider">
                      <span className="material-symbols-outlined text-sm">menu_book</span>
                      Study Guide & Concept Outline
                    </h4>
                    <div className="text-xs text-on-surface leading-relaxed whitespace-pre-wrap font-medium">
                      {aiTips}
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="flex justify-end pt-5 border-t border-outline-variant/30 mt-6">
              <button 
                type="button" 
                onClick={() => setShowAICompanion(false)}
                className="px-5 py-2.5 bg-rust hover:bg-primary text-white text-xs font-bold rounded-lg shadow-sm"
              >
                Got it, Thanks!
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
