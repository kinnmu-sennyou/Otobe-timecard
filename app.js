const ENDPOINT_URL = "https://script.google.com/macros/s/AKfycbykqf1T967tzrQ_A63vHsMfrNp_QBuoaRAfOvchF0MEpZ1ob5xgGXeNbglUvTj-rw8uKg/exec";
const APP_VERSION = "parking-by-weekday-20260928-73";

const BASE_EMPLOYEES = [
  { name: "手塚　慎之介", no: "022", sheetName: "手塚　慎之介", sheetUrl: "https://docs.google.com/spreadsheets/d/1m4tl85YA7-5f_qj8oxV2WRgyseEx1P_Jzfrb4Kr6YAg/edit?gid=330057484#gid=330057484" },
  { name: "中尾　奏可", no: "049", sheetName: "中尾　奏可", sheetUrl: "https://docs.google.com/spreadsheets/d/1m4tl85YA7-5f_qj8oxV2WRgyseEx1P_Jzfrb4Kr6YAg/edit?gid=1481858578#gid=1481858578" },
  { name: "池田 詩", no: "025", sheetName: "池田 詩", sheetUrl: "https://docs.google.com/spreadsheets/d/1m4tl85YA7-5f_qj8oxV2WRgyseEx1P_Jzfrb4Kr6YAg/edit?gid=291951693#gid=291951693" },
  { name: "山田 英之", no: "015", sheetName: "山田 英之", sheetUrl: "https://docs.google.com/spreadsheets/d/1m4tl85YA7-5f_qj8oxV2WRgyseEx1P_Jzfrb4Kr6YAg/edit?gid=715259581#gid=715259581" },
];

const ACTIONS = ["出勤", "退勤", "現刻出勤", "途中退社", "有給", "出張"];
const BREAK_MODES = ["normal", "none", "minutes15", "minutes30", "minutes45"];
const DEFAULT_EMPLOYEE_KEY = "timecard:defaultEmployeeNo";
const EXTRA_EMPLOYEES_KEY = "timecard:extraEmployees";
const SHEET_BROWSER_MEMO_KEY = "timecard:sheetBrowserMemo";

let EMPLOYEES = [];
let selectedEmployee = null;
let selectedAction = "出勤";
let selectedCorrectionAction = "出勤";
let selectedBreakMode = "normal";
let isSending = false;

// 起動時の裏情報取得は軽量処理だけを並列実行します。
// 通常操作も裏処理待ちにせずApps Scriptへ直接送信します。
const FOREGROUND_SCRIPT_TIMEOUT_MS = 195000; // サーバー側の最大3分Lock待機より少し長く待つ
const BACKGROUND_SCRIPT_TIMEOUT_MS = 30000;

let selectedSheetEmployeeNos = new Set();
let hasInitializedSheetSelection = false;
let isSheetStaffListExpanded = false;

const AKUGYO_HOLD_MS = 5000;
const AKUGYO_HOLD_MOVE_CANCEL_PX = 18;
let akugyoHoldTimer = null;
let akugyoHoldPointerId = null;
let akugyoHoldStartX = 0;
let akugyoHoldStartY = 0;
let akugyoHoldArmed = false;
let isAkugyoMode = false;
let isAkugyoModeChanging = false;
let hasConfirmedAkugyoModeState = false;
let akugyoGestureReady = false;
let currentPunchStatusResult = null;
let currentPunchStatusMonthLabel = "";
let akugyoLeaveCalendarYear = new Date().getFullYear();
let akugyoLeaveCalendarEntries = {};
let akugyoLeaveCalendarSavedEntries = {};
let akugyoLeaveCalendarScheduledOffWeekdays = [];
let akugyoLeaveCalendarEditModesByMonth = Array.from({ length: 12 }, () => "休暇日");
let akugyoLeaveCalendarDirty = false;

const employeeSearchInput = document.getElementById("employeeSearch");
const employeeSelect = document.getElementById("employeeSelect");
const actionButtons = document.getElementById("actionButtons");
const breakSelect = document.getElementById("breakSelect");
const selectedEmployeeText = document.getElementById("selectedEmployee");
const setDefaultEmployeeButton = document.getElementById("setDefaultEmployeeButton");
const changeDefaultEmployeeButton = document.getElementById("changeDefaultEmployeeButton");
const defaultEmployeeUnregisteredArea = document.getElementById("defaultEmployeeUnregisteredArea");
const defaultEmployeeRegisteredArea = document.getElementById("defaultEmployeeRegisteredArea");
const defaultEmployeeStatus = document.getElementById("defaultEmployeeStatus");
const defaultStaffRegistrationSummary = document.getElementById("defaultStaffRegistrationSummary");
const returnToDefaultEmployeeButton = document.getElementById("returnToDefaultEmployeeButton");
const refreshStaffListButton = document.getElementById("refreshStaffListButton");
const editUpdateButton = document.getElementById("editUpdateButton");
const editDeleteButton = document.getElementById("editDeleteButton");
const correctionActionButtons = document.getElementById("correctionActionButtons");
const correctionWeek40OverInput = document.getElementById("correctionWeek40OverInput");
const pdfButton = document.getElementById("pdfButton");
const editDate = document.getElementById("editDate");
const editTime = document.getElementById("editTime");
const todayStatus = document.getElementById("todayStatus");
const yesterdayAlert = document.getElementById("yesterdayAlert");
const message = document.getElementById("message");
const updateStatus = document.getElementById("updateStatus");
const pdfLinkArea = document.getElementById("pdfLinkArea");
const sheetTargetMonth = document.getElementById("sheetTargetMonth");
const sheetStaffSearch = document.getElementById("sheetStaffSearch");
const sheetBrowserMemo = document.getElementById("sheetBrowserMemo");
const sheetStaffChecklist = document.getElementById("sheetStaffChecklist");
const sheetStaffListToggleButton = document.getElementById("sheetStaffListToggleButton");
const selectAllSheetStaffButton = document.getElementById("selectAllSheetStaffButton");
const clearAllSheetStaffButton = document.getElementById("clearAllSheetStaffButton");
const sheetSelectionCount = document.getElementById("sheetSelectionCount");

const addStaffButton = document.getElementById("addStaffButton");
const newEmploymentType = document.getElementById("newEmploymentType");
const newStaffName = document.getElementById("newStaffName");
const newEmployeeNo = document.getElementById("newEmployeeNo");
const newCommuteMethod = document.getElementById("newCommuteMethod");
const newParkingNumber = document.getElementById("newParkingNumber");
const newWarehouseUnder = document.getElementById("newWarehouseUnder");
const newParkingWeekdayToggle = document.getElementById("newParkingWeekdayToggle");
const newParkingWeekdayPanel = document.getElementById("newParkingWeekdayPanel");
const newStartTime = document.getElementById("newStartTime");
const newEndTime = document.getElementById("newEndTime");
const newBreakMinutes = document.getElementById("newBreakMinutes");
const newStaffWeeklyScheduleGrid = document.getElementById("newStaffWeeklyScheduleGrid");
const registrationTargetEmployee = document.getElementById("registrationTargetEmployee");
const registrationEditStatus = document.getElementById("registrationEditStatus");
const reloadRegistrationButton = document.getElementById("reloadRegistrationButton");
const saveRegistrationButton = document.getElementById("saveRegistrationButton");
const editRegistrationEmploymentType = document.getElementById("editRegistrationEmploymentType");
const editRegistrationStaffName = document.getElementById("editRegistrationStaffName");
const editRegistrationEmployeeNo = document.getElementById("editRegistrationEmployeeNo");
const editRegistrationCommuteMethod = document.getElementById("editRegistrationCommuteMethod");
const editRegistrationParkingNumber = document.getElementById("editRegistrationParkingNumber");
const editRegistrationWarehouseUnder = document.getElementById("editRegistrationWarehouseUnder");
const editParkingWeekdayToggle = document.getElementById("editParkingWeekdayToggle");
const editParkingWeekdayPanel = document.getElementById("editParkingWeekdayPanel");
const editRegistrationStartTime = document.getElementById("editRegistrationStartTime");
const editRegistrationEndTime = document.getElementById("editRegistrationEndTime");
const editRegistrationBreakMinutes = document.getElementById("editRegistrationBreakMinutes");
const editRegistrationBulkTimeInput = document.getElementById("editRegistrationBulkTimeInput");
const applyRegistrationBulkTimeButton = document.getElementById("applyRegistrationBulkTimeButton");
const registrationWeeklyScheduleGrid = document.getElementById("registrationWeeklyScheduleGrid");
const scheduleTargetEmployee = document.getElementById("scheduleTargetEmployee");
const weeklyScheduleGrid = document.getElementById("weeklyScheduleGrid");
const weeklyScheduleDisplay = document.getElementById("weeklyScheduleDisplay");
const saveWeeklyScheduleButton = document.getElementById("saveWeeklyScheduleButton");
const weeklyScheduleStatus = document.getElementById("weeklyScheduleStatus");
const weeklyScheduleEditor = document.getElementById("weeklyScheduleEditor");
const bulkScheduleTimeInput = document.getElementById("bulkScheduleTimeInput");
const applyBulkScheduleTimeButton = document.getElementById("applyBulkScheduleTimeButton");
const applyNewStaffStartTimeButton = document.getElementById("applyNewStaffStartTimeButton");
const timePickerModal = document.getElementById("timePickerModal");
const timePickerCloseButton = document.getElementById("timePickerCloseButton");
const timePickerHourButton = document.getElementById("timePickerHourButton");
const timePickerMinuteButton = document.getElementById("timePickerMinuteButton");
const timePickerInstruction = document.getElementById("timePickerInstruction");
const timePickerClockFace = document.getElementById("timePickerClockFace");
const timePickerHand = document.getElementById("timePickerHand");
const timePickerNumberLayer = document.getElementById("timePickerNumberLayer");
const timePickerCancelButton = document.getElementById("timePickerCancelButton");
const timePickerConfirmButton = document.getElementById("timePickerConfirmButton");

let registrationOriginalEmployeeNo = "";
let registrationOriginalName = "";
let registrationLoadToken = 0;
// 表示専用。サーバーの登録内容を再利用し、打刻データや勤務表には書き込みません。
const defaultStaffRegistrationCache = new Map();

let timePickerTarget = null;
let timePickerPhase = "hour";
let timePickerHour = 8;
let timePickerMinute = 0;

const retireStaffButton = document.getElementById("retireStaffButton");
const retireTargetEmployee = document.getElementById("retireTargetEmployee");
const retireKeyInput = document.getElementById("retireKeyInput");

const adminOpenKeyInput = document.getElementById("adminOpenKeyInput");
const showAllSheetsButton = document.getElementById("showAllSheetsButton");
const scrollToTopButton = document.getElementById("scrollToTopButton");
const scrollToBottomButton = document.getElementById("scrollToBottomButton");

// ===== 通常打刻・永続キュー連携 V3 (2026-11-26) =====
// このブロック全体を現在の app.js の単独行 init(); の直前へ追加する。
// 既存関数・HTML・CSS・ENDPOINT_URLは変更しない。
(function installOtobeQueueUi() {
  "use strict";
  const basePost = postToScript;
  const baseConfirm = confirmPunchBeforeSending;
  const basePunch = punchNow;
  const baseCorrection = punchBySpecifiedDateTime;
  const baseDelete = deletePunchBySpecifiedDate;
  const baseBatch = saveAkugyoPunchStatusEdits;
  let currentPreflight = null;
  let currentPunch = null;
  let capable = false;
  let checkingGuard = false;
  const shownFailures = new Set();
  let activeDialog = null;
  let pendingDialogs = [];

  function requestId() {
    if (window.crypto && typeof window.crypto.randomUUID === "function") return window.crypto.randomUUID();
    if (window.crypto && typeof window.crypto.getRandomValues === "function") {
      return Array.from(window.crypto.getRandomValues(new Uint8Array(24)), b=>b.toString(16).padStart(2,"0")).join("");
    }
    throw new Error("安全な打刻受付IDを作成できません。ブラウザを更新してください。");
  }
  function currentEmployeeIs(no) {
    return selectedEmployee && String(selectedEmployee.no) === String(no) && String(getDefaultEmployeeNo()) === String(no);
  }
  function makeText(tag,text,style) {
    const el=document.createElement(tag);
    el.textContent=String(text);
    Object.assign(el.style,{textAlign:"center",margin:"0",overflowWrap:"anywhere"},style||{});
    return el;
  }
  function enqueueDialog(title,lines,details,employeeNo) {
    const key=title+":"+employeeNo;
    if ((activeDialog && activeDialog.key===key)||pendingDialogs.some(x=>x.key===key)) return;
    pendingDialogs.push({title,lines,details,employeeNo,key});
    showNextDialog();
  }
  function showNextDialog() {
    if(activeDialog) return;
    const item=pendingDialogs.shift();
    if(!item) return;
    if(!currentEmployeeIs(item.employeeNo)) {showNextDialog();return;}
    activeDialog=item;
    const previousFocus=document.activeElement;
    const box=document.createElement("dialog");
    box.id="otobeQueueNoticeDialog";
    box.setAttribute("aria-labelledby","otobeQueueNoticeTitle");
    Object.assign(box.style,{
      boxSizing:"border-box",width:"min(92vw, 460px)",maxWidth:"92vw",maxHeight:"88vh",overflowY:"auto",
      padding:"24px 20px",border:"1px solid #f0cbd5",borderRadius:"18px",background:"#fff",
      color:"#333",boxShadow:"0 14px 50px rgba(0,0,0,.23)",fontFamily:"inherit",textAlign:"center",margin:"auto"
    });
    const title=makeText("h2",item.title,{fontSize:"20px",fontWeight:"700",color:"#8a3f59",marginBottom:"18px"});
    title.id="otobeQueueNoticeTitle";
    box.appendChild(title);
    for(const line of item.lines) box.appendChild(makeText("p",line,{fontSize:"15px",lineHeight:"1.75",marginBottom:"10px",whiteSpace:"pre-line"}));
    if(item.details && item.details.length) {
      box.appendChild(makeText("p","正常に反映できなかった打刻内容",{fontWeight:"700",fontSize:"15px",margin:"18px 0 10px"}));
      for(const detail of item.details) {
        const block=document.createElement("div");
        Object.assign(block.style,{padding:"12px 8px",margin:"0 0 10px",border:"1px solid #ead9df",borderRadius:"12px",background:"#fff8fa",textAlign:"center"});
        const date=String(detail.date||"").replace(/^(\d{4})-(\d{2})-(\d{2})$/,"$1年$2月$3日");
        block.appendChild(makeText("p",date,{fontSize:"15px",fontWeight:"700",marginBottom:"5px"}));
        block.appendChild(makeText("p",`打刻種類：${detail.action||""}`,{fontSize:"15px",fontWeight:"700",marginBottom:"5px"}));
        if(!["有給","出張"].includes(detail.action)) {
          block.appendChild(makeText("p",`打刻時刻（補正用）：${detail.time||""}`,{fontSize:"14px",marginBottom:"4px"}));
          if(detail.clickedTime && detail.clickedTime!==detail.time) block.appendChild(makeText("p",`ボタン押下時刻：${detail.clickedTime}`,{fontSize:"13px",marginBottom:"4px"}));
          block.appendChild(makeText("p",`休憩時間：${detail.breakMinutes}分`,{fontSize:"14px",marginBottom:"4px"}));
        }
        block.appendChild(makeText("p",`週40時間超：${detail.week40Over === "" || detail.week40Over == null ? "指定なし" : detail.week40Over}`,{fontSize:"14px"}));
        box.appendChild(block);
      }
    }
    const close=makeText("button","閉じる",{display:"block",margin:"18px auto 0",minWidth:"140px",width:"auto",padding:"10px 20px",border:"1px solid #e4bdc9",borderRadius:"10px",background:"#fff0f4",color:"#8a3f59",fontWeight:"700",fontSize:"15px",cursor:"pointer",textAlign:"center"});
    close.type="button";
    // 既存の選択制限に巻き込まれないよう、通知の閉じるだけは常に操作できる。
    close.setAttribute("data-otobe-queue-close","true");
    box.appendChild(close);
    document.body.appendChild(box);
    let fallback=null;
    function finish() {
      if(!activeDialog || activeDialog!==item) return;
      activeDialog=null;
      try{if(box.open && typeof box.close==="function")box.close();}catch(e){}
      box.remove();
      if(fallback)fallback.remove();
      if(previousFocus && previousFocus.isConnected && typeof previousFocus.focus==="function") previousFocus.focus();
      showNextDialog();
    }
    close.addEventListener("click",finish);
    box.addEventListener("cancel",event=>{event.preventDefault();finish();});
    try {
      if(typeof box.showModal!=="function")throw new Error("dialog not supported");
      box.showModal();
    }catch(error){
      fallback=document.createElement("div");
      Object.assign(fallback.style,{position:"fixed",inset:"0",zIndex:"2147483647",display:"flex",alignItems:"center",justifyContent:"center",background:"rgba(0,0,0,.4)",padding:"12px"});
      document.body.appendChild(fallback);
      fallback.appendChild(box);
      box.setAttribute("open","");
      Object.assign(box.style,{position:"relative",display:"block"});
    }
    close.focus();
  }
  function showBlocked(no) {
    enqueueDialog("打刻処理中",[
      "現在、打刻内容を勤務表に反映しています。",
      "処理が完了するまで修正打刻はご利用いただけません。",
      "しばらくしてから再度お試しください。"
    ],[],no);
  }
  function showFailures(no,failures) {
    if(!currentEmployeeIs(no)||!Array.isArray(failures))return;
    const fresh=failures.filter(item=>item && item.id && !shownFailures.has(item.id));
    if(!fresh.length)return;
    fresh.forEach(item=>shownFailures.add(item.id));
    const yesterday=getYesterdayDateKey();
    const message=fresh.every(item=>item.date===yesterday)
      ? "前日の打刻処理が正常にできませんでした。申し訳ございませんが修正打刻による手動補正をお願い致します。"
      : "過去の打刻処理が正常にできませんでした。申し訳ございませんが修正打刻による手動補正をお願い致します。";
    enqueueDialog("打刻処理エラー",[message],fresh,no);
  }

  // 既存の打刻前警告をそのまま使用する。通常打刻だけ同じ受付ID・押下時刻を渡す。
  confirmPunchBeforeSending = async function(payload) {
    if(!payload || payload.mode!=="punch") return baseConfirm.apply(this,arguments);
    if(!payload.queueRequestId) payload.queueRequestId=requestId();
    const previous=currentPreflight;
    currentPreflight=payload;
    try{return await baseConfirm.apply(this,arguments);}
    finally{currentPreflight=previous;}
  };

  postToScript = async function(payload,options) {
    let outgoing=payload;
    if(payload && payload.mode==="punchPreflight" && payload.targetMode==="punch" && currentPreflight) {
      outgoing=Object.assign({},payload,{queueRequestId:currentPreflight.queueRequestId,timestamp:currentPreflight.timestamp});
    }
    if(payload && payload.mode==="punch" && !payload.queueRequestId) {
      outgoing=Object.assign({},payload,{queueRequestId:requestId()});
    }
    const result=await basePost.call(this,outgoing,options);
    if(result && Array.isArray(result.queueFailures)) capable=true;
    if(result && result.queueAccepted) {
      capable=true;
      if(currentPunch && outgoing && outgoing.mode==="punch") currentPunch.receipt=result;
    }
    if(result && result.queueBlocked && outgoing) {
      capable=true;
      showBlocked(outgoing.employeeNo);
    }
    if(outgoing && outgoing.mode==="yesterdayAlert" && result && result.ok) {
      showFailures(outgoing.employeeNo,result.queueFailures);
    }
    return result;
  };

  // 一時保存が確定した時だけ既存の成功欄の文字を「打刻完了」にする。新しい画面は増やさない。
  punchNow=async function(triggerButton,action){
    if(isSending) return basePunch.apply(this,arguments);
    const context={receipt:null,name:selectedEmployee?selectedEmployee.name:"",action:ACTIONS.includes(action)?action:selectedAction};
    currentPunch=context;
    try{return await basePunch.apply(this,arguments);}
    finally{
      if(currentPunch===context) currentPunch=null;
      if(context.receipt && context.receipt.ok && context.receipt.queued){
        showMessage(`${context.name}：${context.action}の打刻が完了しました。`,"ok");
        setUpdateStatus(`打刻完了：${context.name}：${context.action}`,"ok");
        if(todayStatus)todayStatus.textContent=`${context.name}：${context.action}の打刻が完了しました。`;
      }
    }
  };

  // サーバーが対応済みの場合だけ、修正・削除の操作前に処理中か確認する。
  // ここで通過しても実際の書込直前にGASがもう一度判定するため、別端末との競合を防げる。
  async function canBeginRepair(employee) {
    if(!capable || !employee || isRestrictedSelection() || isSending) return true;
    if(checkingGuard)return false;
    checkingGuard=true;
    try{
      const result=await basePost({mode:"queueGuard",employeeNo:employee.no,name:employee.name,sheetName:employee.sheetName,appVersion:APP_VERSION});
      if(result && result.queueBlocked){showBlocked(employee.no);return false;}
      // 旧版への切り戻し・通信不調の場合は既存の操作に戻し、書込時のサーバー判定を優先。
      return true;
    }catch(error){return true;}
    finally{checkingGuard=false;}
  }
  punchBySpecifiedDateTime=async function(){
    if(!await canBeginRepair(selectedEmployee))return;
    return baseCorrection.apply(this,arguments);
  };
  deletePunchBySpecifiedDate=async function(){
    if(!await canBeginRepair(selectedEmployee))return;
    return baseDelete.apply(this,arguments);
  };
  saveAkugyoPunchStatusEdits=async function(){
    if(!await canBeginRepair(getDefaultEmployeeForAkugyoMode()))return;
    return baseBatch.apply(this,arguments);
  };
})();
// ===== 通常打刻・永続キュー連携ここまで =====

init();

async function init() {
  loadEmployees();

  setupEmployeeSearchEvents();
  setupDefaultEmployeeRegistration();
  setupStaffListRefresh();
  setupRestrictedSelectionGuard();
  buildEmployeeSelector("");
  buildActionEvents();
  buildCorrectionActionEvents();
  buildBreakEvents();
  initEditDateTime();
  setupWeeklySchedule();
  setupAddStaffForm();
  setupRegistrationEditForm();
  setupRetireStaff();
  setupSheetOpenSelection();
  setupAdminSheetOpen();
  setupScrollToTopButton();
  setupAkugyoGesture();

  editUpdateButton.addEventListener("click", punchBySpecifiedDateTime);
  if (editDeleteButton) editDeleteButton.addEventListener("click", deletePunchBySpecifiedDate);
  pdfButton.addEventListener("click", openStaffSheet);
  setupPunchStatusButton();

  const defaultNo = normalizeEmployeeNo(localStorage.getItem(DEFAULT_EMPLOYEE_KEY));
  const initialEmployee = EMPLOYEES.find((emp) => emp.no === defaultNo) || null;

  if (initialEmployee) {
    // 起動時の昨日確認は、悪行モード状態と一緒にバックグラウンド取得します。
    selectEmployee(initialEmployee, { skipYesterdayAlert: true });
  } else {
    // デフォルト未登録端末は、初回を必ず未選択にします。
    selectedEmployee = null;
    if (selectedEmployeeText) selectedEmployeeText.textContent = "未選択";
    if (retireTargetEmployee) retireTargetEmployee.textContent = "未選択";
    if (todayStatus) todayStatus.textContent = "スタッフを選択してください。";
    resetRegistrationEditView(null);
    setYesterdayAlertVisible(false);
  }
  buildEmployeeSelector("");

  renderSheetStaffChecklist();
  selectAction(selectedAction);
  selectCorrectionAction(selectedCorrectionAction);
  selectBreakMode(selectedBreakMode);
  setUpdateStatus("更新状況：待機中", "neutral");

  // 起動時は端末内キャッシュのスタッフ一覧をそのまま使います。
  // サーバー同期は、悪行モード状態と前日打刻忘れ確認だけを裏で取得します。
  void runStartupInformationSync();
}

async function runStartupInformationSync() {
  const steps = [
    { label: "モード情報", run: () => syncAkugyoModeForDefaultEmployee(false, { priority: "background" }) },
    {
      label: "前日打刻情報",
      run: () => {
        const employee = getDefaultEmployeeForAkugyoMode();
        return checkYesterdayPunchAlert(employee, { priority: "background" });
      },
    },
  ];

  // 新しい端末など、スタッフ一覧キャッシュがまだ無い場合だけ初回同期します。
  // 一度取得した後は、起動のたびに自動同期しません。
  if (!hasUsableStaffListCache()) {
    steps.unshift({ label: "スタッフ情報", run: () => refreshEmployeesAfterStartup({ priority: "background" }) });
  }

  showStartupSyncProgress(0, steps.length, "情報取得中...");
  let completed = 0;
  let failedCount = 0;

  await Promise.all(steps.map(async (step) => {
    try {
      const succeeded = await step.run();
      if (succeeded === false) failedCount += 1;
    } catch (error) {
      failedCount += 1;
      console.warn(`${step.label}のバックグラウンド取得に失敗しました。`, error);
    } finally {
      completed += 1;
      showStartupSyncProgress(completed, steps.length, "情報取得中...");
    }
  }));

  finishStartupSyncProgress(failedCount === 0);
}

function ensureStartupSyncIndicator() {
  let indicator = document.getElementById("startupSyncIndicator");
  if (indicator) return indicator;

  indicator = document.createElement("div");
  indicator.id = "startupSyncIndicator";
  indicator.className = "startup-sync-indicator";
  indicator.hidden = true;
  indicator.setAttribute("role", "status");
  indicator.setAttribute("aria-live", "polite");

  const ring = document.createElement("span");
  ring.className = "startup-sync-ring";
  ring.setAttribute("aria-hidden", "true");

  const text = document.createElement("span");
  text.className = "startup-sync-text";

  indicator.append(ring, text);
  document.body.appendChild(indicator);
  return indicator;
}

function showStartupSyncProgress(completed, total, messageText) {
  const indicator = ensureStartupSyncIndicator();
  const ring = indicator.querySelector(".startup-sync-ring");
  const text = indicator.querySelector(".startup-sync-text");
  const safeTotal = Math.max(1, Number(total) || 1);
  const safeCompleted = Math.max(0, Math.min(safeTotal, Number(completed) || 0));
  const percent = Math.round((safeCompleted / safeTotal) * 100);

  if (ring) ring.style.setProperty("--startup-sync-progress", `${percent}%`);
  if (text) text.textContent = `${messageText || "情報取得中..."} ${safeCompleted}/${safeTotal}`;
  indicator.classList.remove("is-finishing", "has-warning");
  indicator.hidden = false;
}

function finishStartupSyncProgress(success) {
  const indicator = ensureStartupSyncIndicator();
  const text = indicator.querySelector(".startup-sync-text");
  const ring = indicator.querySelector(".startup-sync-ring");
  if (ring) ring.style.setProperty("--startup-sync-progress", "100%");
  if (text) text.textContent = success ? "情報取得完了" : "情報取得終了";
  indicator.classList.toggle("has-warning", !success);
  indicator.classList.add("is-finishing");
  window.setTimeout(() => {
    indicator.hidden = true;
    indicator.classList.remove("is-finishing", "has-warning");
  }, success ? 900 : 1800);
}

async function refreshEmployeesAfterStartup(requestOptions) {
  const selectedNo = selectedEmployee ? selectedEmployee.no : "";

  try {
    await refreshEmployeesFromScript(false, true, requestOptions);

    if (selectedNo) {
      const refreshedSelected = EMPLOYEES.find((emp) => emp.no === selectedNo) || null;
      if (refreshedSelected) {
        selectedEmployee = refreshedSelected;
        if (selectedEmployeeText) selectedEmployeeText.textContent = `${refreshedSelected.no} ${refreshedSelected.name}`;
        if (retireTargetEmployee) retireTargetEmployee.textContent = `${refreshedSelected.no} ${refreshedSelected.name}`;
      }
    }

    buildEmployeeSelector(employeeSearchInput ? employeeSearchInput.value : "");
    renderSheetStaffChecklist();
    updateDefaultEmployeeRegistrationUi();
    updateSelectedEmployeeAccessLock();
    updatePunchStatusButtonState();
    updateAkugyoLeaveCalendarButtonState();
    if (!selectedEmployee || selectedEmployee.no !== getDefaultEmployeeNo()) {
      void loadMissingDefaultStaffRegistrationSummary();
    }
    return true;
  } catch (error) {
    console.warn("スタッフ一覧のバックグラウンド更新に失敗したため、端末内の情報を継続して使用します。", error);
    return false;
  }
}

function hasUsableStaffListCache() {
  try {
    const raw = localStorage.getItem(EXTRA_EMPLOYEES_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.some((emp) => emp && emp.no && emp.name);
  } catch (error) {
    return false;
  }
}

function loadEmployees() {
  const extras = readExtraEmployees();
  const map = new Map();

  [...BASE_EMPLOYEES, ...extras].forEach((emp) => {
    if (!emp || !emp.no || !emp.name) return;
    map.set(String(emp.no).padStart(3, "0"), {
      name: emp.name,
      no: String(emp.no).padStart(3, "0"),
      sheetName: emp.sheetName || emp.name,
      sheetUrl: emp.sheetUrl || "",
    });
  });

  EMPLOYEES = sortEmployeesByEmployeeNo(Array.from(map.values()));
}

function sortEmployeesByEmployeeNo(employees) {
  return [...(Array.isArray(employees) ? employees : [])].sort((a, b) => {
    const noA = Number(normalizeEmployeeNo(a && a.no));
    const noB = Number(normalizeEmployeeNo(b && b.no));

    if (Number.isFinite(noA) && Number.isFinite(noB) && noA !== noB) {
      return noA - noB;
    }

    return normalizeName(a && a.name).localeCompare(normalizeName(b && b.name), "ja");
  });
}


async function refreshEmployeesFromScript(showStatus, skipMaintenance, requestOptions) {
  const result = await postToScript({
    mode: "listStaff",
    skipMaintenance: Boolean(skipMaintenance),
    appVersion: APP_VERSION,
  }, requestOptions);

  if (!result || !result.ok || !Array.isArray(result.employees)) {
    throw new Error((result && result.message) || "スタッフ一覧を取得できませんでした。");
  }

  EMPLOYEES = sortEmployeesByEmployeeNo(result.employees.map((emp) => ({
    name: emp.name,
    no: normalizeEmployeeNo(emp.no),
    sheetName: emp.sheetName || emp.name,
    sheetUrl: emp.sheetUrl || "",
  })));

  localStorage.setItem(EXTRA_EMPLOYEES_KEY, JSON.stringify(EMPLOYEES));
  renderSheetStaffChecklist();

  if (showStatus) {
    showMessage(result.message || "スタッフ一覧を更新しました。", "ok");
  }
}

function setupStaffListRefresh() {
  if (!refreshStaffListButton) return;
  refreshStaffListButton.addEventListener("click", refreshStaffListManually);
}

async function refreshStaffListManually() {
  if (!refreshStaffListButton || isSending) return;

  const selectedNo = selectedEmployee ? selectedEmployee.no : "";
  refreshStaffListButton.disabled = true;
  refreshStaffListButton.textContent = "更新中...";

  try {
    // 手動更新はスタッフ一覧だけを取得し、重い勤務表保守処理は走らせません。
    await refreshEmployeesFromScript(false, true);

    if (selectedNo) {
      const refreshedSelected = EMPLOYEES.find((emp) => emp.no === selectedNo) || null;
      if (refreshedSelected) {
        selectedEmployee = refreshedSelected;
        if (selectedEmployeeText) selectedEmployeeText.textContent = `${refreshedSelected.no} ${refreshedSelected.name}`;
        if (retireTargetEmployee) retireTargetEmployee.textContent = `${refreshedSelected.no} ${refreshedSelected.name}`;
      } else {
        selectedEmployee = null;
        if (selectedEmployeeText) selectedEmployeeText.textContent = "未選択";
        if (retireTargetEmployee) retireTargetEmployee.textContent = "未選択";
        if (todayStatus) todayStatus.textContent = "スタッフを選択してください。";
        resetRegistrationEditView(null);
        setYesterdayAlertVisible(false);
      }
    }

    buildEmployeeSelector(employeeSearchInput ? employeeSearchInput.value : "");
    renderSheetStaffChecklist();
    updateDefaultEmployeeRegistrationUi();
    updateSelectedEmployeeAccessLock();
    updatePunchStatusButtonState();
    updateAkugyoLeaveCalendarButtonState();
    if (!selectedEmployee || selectedEmployee.no !== getDefaultEmployeeNo()) {
      void loadMissingDefaultStaffRegistrationSummary();
    }
    showMessage("スタッフ一覧を最新情報に更新しました。", "ok");
  } catch (error) {
    handleError(error);
  } finally {
    refreshStaffListButton.disabled = false;
    refreshStaffListButton.textContent = "スタッフ一覧更新";
  }
}

function readExtraEmployees() {
  try {
    const raw = localStorage.getItem(EXTRA_EMPLOYEES_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    console.warn("追加スタッフ情報を読み込めませんでした。", error);
    return [];
  }
}

function saveExtraEmployee(emp) {
  const extras = readExtraEmployees();
  const exists = extras.some((item) => String(item.no).padStart(3, "0") === emp.no);

  if (!exists) {
    extras.push(emp);
    localStorage.setItem(EXTRA_EMPLOYEES_KEY, JSON.stringify(extras));
  }
}

function removeExtraEmployee(employeeNo) {
  const targetNo = normalizeEmployeeNo(employeeNo);
  const extras = readExtraEmployees().filter((item) => normalizeEmployeeNo(item.no) !== targetNo);
  localStorage.setItem(EXTRA_EMPLOYEES_KEY, JSON.stringify(extras));
}

function setupEmployeeSearchEvents() {
  if (employeeSearchInput) {
    employeeSearchInput.addEventListener("input", () => {
      buildEmployeeSelector(employeeSearchInput.value);
    });
  }

  if (employeeSelect) {
    employeeSelect.addEventListener("change", () => {
      const emp = EMPLOYEES.find((item) => item.no === employeeSelect.value);
      if (emp) {
        selectEmployee(emp);
      }
    });
  }
}

function buildEmployeeSelector(query) {
  if (!employeeSelect) return;

  const searchText = String(query || "").trim();
  const normalizedQuery = normalizeName(searchText).toLowerCase();
  const numericQuery = searchText.replace(/\D/g, "");
  const isSearching = Boolean(normalizedQuery || numericQuery);
  const defaultNo = normalizeEmployeeNo(localStorage.getItem(DEFAULT_EMPLOYEE_KEY));
  const defaultEmployee = EMPLOYEES.find((emp) => emp.no === defaultNo) || null;

  let candidates = [];

  if (isSearching) {
    candidates = EMPLOYEES.filter((emp) => {
      const nameText = normalizeName(emp.name).toLowerCase();
      const noText = normalizeEmployeeNo(emp.no);
      return nameText.includes(normalizedQuery) || (numericQuery && noText.includes(numericQuery));
    });
  } else if (selectedEmployee) {
    candidates = [selectedEmployee];
  } else if (defaultEmployee) {
    // デフォルト登録済みなら、従来どおり登録スタッフを表示します。
    candidates = [defaultEmployee];
  } else {
    // デフォルト未登録の初回だけ、未選択のまま全スタッフから選べるようにします。
    candidates = [...EMPLOYEES];
  }

  candidates = sortEmployeesByEmployeeNo(candidates);

  employeeSelect.innerHTML = "";

  if (!selectedEmployee && !defaultEmployee && !isSearching) {
    const placeholder = document.createElement("option");
    placeholder.value = "";
    placeholder.textContent = "スタッフを選択してください";
    placeholder.selected = true;
    employeeSelect.appendChild(placeholder);
  }

  if (!candidates.length) {
    const option = document.createElement("option");
    option.value = "";
    option.textContent = "該当スタッフがいません";
    employeeSelect.appendChild(option);
    employeeSelect.disabled = true;
    return;
  }

  employeeSelect.disabled = isSending;

  candidates.forEach((emp) => {
    const option = document.createElement("option");
    option.value = emp.no;
    option.textContent = `${emp.no} ${emp.name}`;
    employeeSelect.appendChild(option);
  });

  if (selectedEmployee && candidates.some((emp) => emp.no === selectedEmployee.no)) {
    employeeSelect.value = selectedEmployee.no;
  } else if (defaultEmployee && candidates.some((emp) => emp.no === defaultEmployee.no)) {
    employeeSelect.value = defaultEmployee.no;
  } else if (!isSearching) {
    employeeSelect.value = "";
  } else {
    employeeSelect.value = candidates[0].no;
  }

  // 検索で候補が絞られた時、selectの候補表示だけ変わってもchangeが発火しない場合があります。
  // そのため、表示中の候補が現在の選択スタッフと違う場合はここで選択中表示も同期します。
  if (isSearching) {
    const displayedEmp = candidates.find((emp) => emp.no === employeeSelect.value);
    if (displayedEmp && (!selectedEmployee || selectedEmployee.no !== displayedEmp.no)) {
      selectEmployee(displayedEmp);
    }
  }
}


function setupDefaultEmployeeRegistration() {
  if (setDefaultEmployeeButton) {
    setDefaultEmployeeButton.addEventListener("click", registerSelectedEmployeeAsDefault);
  }
  if (changeDefaultEmployeeButton) {
    changeDefaultEmployeeButton.addEventListener("click", changeDefaultEmployee);
  }
  if (returnToDefaultEmployeeButton) {
    returnToDefaultEmployeeButton.addEventListener("click", returnToDefaultEmployeeSelection);
  }
  updateDefaultEmployeeRegistrationUi();
}

function registerSelectedEmployeeAsDefault() {
  if (!selectedEmployee) {
    showMessage("先にデフォルト登録するスタッフを選んでください。", "error");
    return;
  }

  localStorage.setItem(DEFAULT_EMPLOYEE_KEY, selectedEmployee.no);
  updateDefaultEmployeeRegistrationUi();
  updateSelectedEmployeeAccessLock();
  showMessage(`${selectedEmployee.name}を、このブラウザの初期スタッフに登録しました。`, "ok");
  void syncAkugyoModeForDefaultEmployee(false, { priority: "background" });
}

function changeDefaultEmployee() {
  if (!selectedEmployee) {
    showMessage("変更先のスタッフを選んでください。", "error");
    return;
  }

  const defaultNo = normalizeEmployeeNo(localStorage.getItem(DEFAULT_EMPLOYEE_KEY));
  const defaultEmployee = EMPLOYEES.find((emp) => emp.no === defaultNo);

  if (defaultEmployee && defaultEmployee.no === selectedEmployee.no) {
    showMessage("現在選択中のスタッフは、すでにデフォルト登録済みです。", "neutral");
    return;
  }

  const currentText = defaultEmployee ? `${defaultEmployee.no} ${defaultEmployee.name}` : "未登録";
  const nextText = `${selectedEmployee.no} ${selectedEmployee.name}`;
  const ok = window.confirm(`デフォルトスタッフを
${currentText}
から
${nextText}
へ変更しますか？`);
  if (!ok) return;

  localStorage.setItem(DEFAULT_EMPLOYEE_KEY, selectedEmployee.no);
  updateDefaultEmployeeRegistrationUi();
  updateSelectedEmployeeAccessLock();
  showMessage(`${selectedEmployee.name}を、このブラウザの初期スタッフに変更しました。`, "ok");
  void syncAkugyoModeForDefaultEmployee(false, { priority: "background" });
}

function returnToDefaultEmployeeSelection() {
  const defaultNo = getDefaultEmployeeNo();
  const defaultEmployee = EMPLOYEES.find((emp) => emp.no === defaultNo);

  if (!defaultEmployee) {
    showMessage("デフォルト登録スタッフが見つかりません。先にデフォルト登録してください。", "error");
    updateDefaultEmployeeRegistrationUi();
    return;
  }

  if (employeeSearchInput) employeeSearchInput.value = "";
  selectEmployee(defaultEmployee);
  buildEmployeeSelector("");
  showMessage(`${defaultEmployee.name}の選択に戻しました。`, "ok");
}

function updateDefaultEmployeeRegistrationUi() {
  const defaultNo = normalizeEmployeeNo(localStorage.getItem(DEFAULT_EMPLOYEE_KEY));
  const defaultEmployee = EMPLOYEES.find((emp) => emp.no === defaultNo);
  const isSelectedDefault = Boolean(selectedEmployee && defaultEmployee && selectedEmployee.no === defaultEmployee.no);

  if (defaultEmployeeUnregisteredArea) {
    defaultEmployeeUnregisteredArea.hidden = Boolean(defaultEmployee);
  }

  if (defaultEmployeeRegisteredArea) {
    defaultEmployeeRegisteredArea.hidden = !defaultEmployee;
  }

  if (setDefaultEmployeeButton) {
    setDefaultEmployeeButton.disabled = !selectedEmployee || isSending;
  }

  if (defaultEmployeeStatus) {
    defaultEmployeeStatus.textContent = defaultEmployee
      ? `デフォルト登録済み：${defaultEmployee.no} ${defaultEmployee.name}`
      : "";
  }

  if (changeDefaultEmployeeButton) {
    changeDefaultEmployeeButton.disabled = !selectedEmployee || isSelectedDefault || isSending;
    changeDefaultEmployeeButton.title = isSelectedDefault
      ? "現在選択中のスタッフがデフォルト登録されています"
      : "選択中スタッフへデフォルトを変更します";
  }

  if (returnToDefaultEmployeeButton) {
    returnToDefaultEmployeeButton.hidden = !defaultEmployee;
    returnToDefaultEmployeeButton.disabled = !defaultEmployee || isSelectedDefault || isSending;
    returnToDefaultEmployeeButton.title = isSelectedDefault
      ? "現在、デフォルト登録スタッフを選択中です"
      : "デフォルト登録スタッフの選択に戻します";
  }

  updatePunchStatusButtonState();
  updateDefaultStaffRegistrationSummaryDisplay();
}

// 基本の登録時刻を、0埋めした HH:MM で表示します。
function normalizeDefaultStaffSummaryClock(value) {
  const formatted = normalizeScheduleTimeForDisplay(value);
  const match = String(formatted || "").match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return "--:--";
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (!Number.isInteger(hour) || hour < 0 || hour > 23 || !Number.isInteger(minute) || minute < 0 || minute > 59) return "--:--";
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

function formatDefaultStaffSummaryMinutes(totalMinutes) {
  if (!Number.isFinite(totalMinutes) || totalMinutes < 0) return "--:--";
  const rounded = Math.round(totalMinutes);
  return `${String(Math.floor(rounded / 60)).padStart(2, "0")}:${String(rounded % 60).padStart(2, "0")}`;
}

function updateDefaultStaffRegistrationSummaryDisplay() {
  if (!defaultStaffRegistrationSummary) return;
  const defaultNo = getDefaultEmployeeNo();
  const employee = EMPLOYEES.find((item) => item.no === defaultNo);
  // 未登録端末では追加欄を出さず、既存画面の余白・配置を維持します。
  if (!defaultNo || !employee) {
    defaultStaffRegistrationSummary.hidden = true;
    return;
  }
  defaultStaffRegistrationSummary.hidden = false;
  if (!defaultStaffRegistrationCache.has(defaultNo)) {
    defaultStaffRegistrationSummary.textContent = "登録内容：読み込み中...";
    return;
  }
  const registration = defaultStaffRegistrationCache.get(defaultNo);
  if (!registration) {
    defaultStaffRegistrationSummary.textContent = "登録内容：取得できませんでした";
    return;
  }
  const start = normalizeDefaultStaffSummaryClock(registration.startTime);
  const end = normalizeDefaultStaffSummaryClock(registration.endTime);
  const breakMinutes = Number(registration.breakMinutes);
  const breakText = formatDefaultStaffSummaryMinutes(breakMinutes);
  let workText = "--:--";
  if (start !== "--:--" && end !== "--:--" && breakText !== "--:--") {
    const [startHour, startMinute] = start.split(":").map(Number);
    const [endHour, endMinute] = end.split(":").map(Number);
    const workMinutes = endHour * 60 + endMinute - startHour * 60 - startMinute - breakMinutes;
    workText = formatDefaultStaffSummaryMinutes(workMinutes);
  }
  defaultStaffRegistrationSummary.textContent =
    `登録内容：出勤${start} / 退勤${end} / 休憩時間${breakText} / 勤務時間${workText}`;
}

// 初回のスタッフ一覧同期時など、デフォルトスタッフが選択されていない場合だけ補完取得。
async function loadMissingDefaultStaffRegistrationSummary() {
  const defaultNo = getDefaultEmployeeNo();
  const employee = EMPLOYEES.find((item) => item.no === defaultNo);
  if (!employee || defaultStaffRegistrationCache.has(defaultNo)) return;
  try {
    const result = await postToScript({
      mode: "getStaffRegistration",
      employeeNo: employee.no,
      name: employee.name,
      appVersion: APP_VERSION,
    }, { priority: "background" });
    if (!result || !result.ok) throw new Error("登録内容を取得できませんでした。");
    defaultStaffRegistrationCache.set(defaultNo, result.registration || result);
  } catch (error) {
    console.warn("デフォルトスタッフ登録内容の表示に失敗しました。", error);
    defaultStaffRegistrationCache.set(defaultNo, null);
  }
  updateDefaultStaffRegistrationSummaryDisplay();
}

function getDefaultEmployeeNo() {
  return normalizeEmployeeNo(localStorage.getItem(DEFAULT_EMPLOYEE_KEY));
}

function isSelectedEmployeeDefault() {
  const defaultNo = getDefaultEmployeeNo();
  return Boolean(selectedEmployee && defaultNo && selectedEmployee.no === defaultNo);
}

function isRestrictedSelection() {
  const defaultNo = getDefaultEmployeeNo();
  return Boolean(defaultNo && selectedEmployee && selectedEmployee.no !== defaultNo);
}

function isAllowedWhileRestricted(target) {
  if (!target || !target.closest) return false;
  return Boolean(target.closest([
    "#employeeSearch",
    "#employeeSelect",
    "#defaultEmployeeUnregisteredArea",
    "#defaultEmployeeRegisteredArea",
    "#returnToDefaultEmployeeButton",
    "#punchStatusButton",
    "#akugyoLeaveCalendarButton",
    "#akugyoLeaveCalendarViewer",
    ".sheet-area",
    ".add-staff-area",
    ".registration-edit-area",
    ".admin-sheet-area",
    ".retire-staff-area",
    ".convenience-area",
    "#scrollToTopButton",
    "#scrollToBottomButton"
  ].join(",")));
}

function setupRestrictedSelectionGuard() {
  const guard = (event) => {
    if (!isRestrictedSelection() || isAllowedWhileRestricted(event.target)) return;
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();
    showMessage("このスタッフは管理項目の確認・変更のみできます。打刻や日付指定修正はデフォルト登録スタッフを選択してください。", "error");
  };

  ["click", "input", "change", "submit"].forEach((type) => {
    document.addEventListener(type, guard, true);
  });

  document.addEventListener("keydown", (event) => {
    if (!isRestrictedSelection() || isAllowedWhileRestricted(event.target)) return;
    if (["Tab", "Shift", "Escape"].includes(event.key)) return;
    guard(event);
  }, true);
}

function updateSelectedEmployeeAccessLock() {
  const locked = isRestrictedSelection();
  document.body.classList.toggle("non-default-staff-selected", locked);

  const allowedSelectors = [
    "#employeeSearch",
    "#employeeSelect",
    "#setDefaultEmployeeButton",
    "#changeDefaultEmployeeButton",
    "#returnToDefaultEmployeeButton",
    "#punchStatusButton",
    "#akugyoLeaveCalendarButton",
    "#akugyoLeaveCalendarViewer",
    ".sheet-area button",
    ".sheet-area input",
    ".sheet-area select",
    ".sheet-area textarea",
    ".add-staff-area button",
    ".add-staff-area input",
    ".add-staff-area select",
    ".registration-edit-area button",
    ".registration-edit-area input",
    ".registration-edit-area select",
    ".admin-sheet-area button",
    ".admin-sheet-area input",
    ".retire-staff-area button",
    ".retire-staff-area input",
    "#scrollToTopButton",
    "#scrollToBottomButton"
  ];

  document.querySelectorAll("button, input, select, textarea").forEach((control) => {
    const allowed = allowedSelectors.some((selector) => control.matches(selector));
    if (locked && !allowed) {
      control.disabled = true;
      control.setAttribute("data-selection-locked", "true");
    } else if (control.hasAttribute("data-selection-locked")) {
      control.removeAttribute("data-selection-locked");
      control.disabled = false;
    }
  });

  if (employeeSearchInput) employeeSearchInput.disabled = Boolean(isSending);
  if (employeeSelect) employeeSelect.disabled = Boolean(isSending || !employeeSelect.options.length);
  updateSheetOpenSelectionState();

  updateDefaultEmployeeRegistrationUi();
  if (adminOpenKeyInput) adminOpenKeyInput.disabled = Boolean(isSending);
  updateShowAllSheetsButtonState();
  if (retireKeyInput) retireKeyInput.disabled = Boolean(isSending);
  updateRetireButtonState();

  if (locked) {
    if (todayStatus) todayStatus.textContent = "デフォルト登録スタッフ以外を選択中です。勤務日時確認・管理機能のみ使用できます。";
    setUpdateStatus("操作制限中：打刻する場合はデフォルト登録スタッフを選択してください。", "error");
  }

  // 通信終了後にこの関数が呼ばれても、打刻の成功・失敗表示を
  // 「更新状況：待機中」で上書きしないようにします。
  // スタッフを選び直した時の待機表示は selectEmployee() 側で行います。
}

function buildActionEvents() {
  if (!actionButtons) return;

  actionButtons.querySelectorAll("[data-action]").forEach((button) => {
    button.addEventListener("click", async () => {
      const action = button.dataset.action;
      selectAction(action);
      await punchNow(button, action);
    });
  });
}

function buildCorrectionActionEvents() {
  if (!correctionActionButtons) return;

  correctionActionButtons.querySelectorAll("[data-correction-action]").forEach((button) => {
    button.addEventListener("click", () => selectCorrectionAction(button.dataset.correctionAction));
  });
}

function selectCorrectionAction(action) {
  selectedCorrectionAction = ACTIONS.includes(action) ? action : "出勤";

  if (!correctionActionButtons) return;
  correctionActionButtons.querySelectorAll("[data-correction-action]").forEach((button) => {
    button.classList.toggle("active", button.dataset.correctionAction === selectedCorrectionAction);
  });
}

function selectEmployee(emp, options) {
  selectedEmployee = emp;
  selectedEmployeeText.textContent = `${emp.no} ${emp.name}`;

  if (retireTargetEmployee) {
    retireTargetEmployee.textContent = `${emp.no} ${emp.name}`;
  }
  updateDefaultEmployeeRegistrationUi();
  updateSelectedEmployeeAccessLock();
  pdfLinkArea.innerHTML = "";
  setUpdateStatus("更新状況：待機中", "neutral");

  if (todayStatus) todayStatus.textContent = `${emp.name} を選択中です。`;
  showMessage(`${emp.name}を選択しました。`, "ok");
  if (!(options && options.skipYesterdayAlert)) checkYesterdayPunchAlert(emp, { priority: "background" });
  resetRegistrationEditView(emp);
  updateSelectedEmployeeAccessLock();
}

function selectAction(action) {
  selectedAction = ACTIONS.includes(action) ? action : "出勤";

  actionButtons.querySelectorAll("[data-action]").forEach((button) => {
    button.classList.toggle("active", button.dataset.action === selectedAction);
  });

  if (selectedEmployee) {
    if (todayStatus) todayStatus.textContent = `${selectedEmployee.name}：${selectedAction}を選択中です。`;
  }
}

function buildBreakEvents() {
  if (!breakSelect) return;
  breakSelect.addEventListener("change", () => selectBreakMode(breakSelect.value));
}

function selectBreakMode(mode) {
  selectedBreakMode = BREAK_MODES.includes(mode) ? mode : "normal";
  if (breakSelect) breakSelect.value = selectedBreakMode;
}

function getSelectedBreakMode() {
  return BREAK_MODES.includes(selectedBreakMode) ? selectedBreakMode : "normal";
}

// 打刻前にApps Scriptへ読み取り専用の試算を依頼する。
// 登録内容・勤務表の比較ロジックはサーバー側と統一し、実行処理には触れない。
async function confirmPunchBeforeSending(payload) {
  if (["有給", "出張"].includes(payload.action)) return true;

  const check = await postToScript({
    mode: "punchPreflight",
    targetMode: payload.mode,
    action: payload.action,
    name: payload.name,
    employeeNo: payload.employeeNo,
    sheetName: payload.sheetName,
    date: payload.date,
    time: payload.time,
    breakMode: payload.breakMode,
    appVersion: APP_VERSION,
  });
  if (!check || !check.ok) {
    throw new Error((check && check.message) || "休憩・勤務時間の事前確認ができませんでした。");
  }

  const messages = [];
  const breakDiff = Number(check.breakDifferenceMinutes);
  if (Number.isFinite(breakDiff) && breakDiff !== 0) {
    messages.push(`この打刻は通常の休憩時間が【${Math.abs(breakDiff)}】分${breakDiff < 0 ? "少ない" : "多い"}時間で打刻しようとしていますが、間違いありませんか？`);
  }

  if (check.workDifferenceMinutes !== null && check.workDifferenceMinutes !== undefined) {
    const workDiff = Number(check.workDifferenceMinutes);
    if (Number.isFinite(workDiff) && workDiff !== 0) {
      messages.push(`この打刻は通常の勤務時間が【${Math.abs(workDiff)}】分${workDiff < 0 ? "少ない" : "多い"}時間で打刻しようとしていますが、間違いありませんか？`);
      // 勤務時間の差には休憩時間の増減も含まれるため、変更した場合だけ補足する。
      if (Number.isFinite(breakDiff) && breakDiff !== 0) {
        messages.push("（※休憩時間の変動があった際は差異も含む）");
      }
    }
  }

  return messages.length ? showPunchConfirmationDialog(messages) : true;
}

function showPunchConfirmationDialog(messages) {
  const overlay = document.getElementById("punchConfirmOverlay");
  const area = document.getElementById("punchConfirmMessages");
  const yesButton = document.getElementById("punchConfirmYes");
  const editButton = document.getElementById("punchConfirmEdit");
  if (!overlay || !area || !yesButton || !editButton) {
    throw new Error("打刻確認画面を表示できませんでした。index.htmlを新しい版へ更新してください。");
  }

  return new Promise((resolve) => {
    const previousFocus = document.activeElement;
    area.replaceChildren();
    messages.forEach((line) => {
      const paragraph = document.createElement("p");
      if (line === "（※休憩時間の変動があった際は差異も含む）") {
        paragraph.textContent = line;
        paragraph.style.fontSize = "13px";
        paragraph.style.color = "#666";
        paragraph.style.marginTop = "-8px";
      } else {
        // HTMLは解釈させず、強調対象だけspanで色付けする。
        String(line).split(/(休憩時間|勤務時間|【\d+】|少ない|多い)/g).forEach((part) => {
          if (!part) return;
          if (/^【\d+】$/.test(part)) {
            paragraph.appendChild(document.createTextNode("【"));
            const number = document.createElement("span");
            number.textContent = part.slice(1, -1);
            number.style.color = "#1555d8";
            number.style.fontWeight = "700";
            paragraph.appendChild(number);
            paragraph.appendChild(document.createTextNode("】"));
          } else if (/^(休憩時間|勤務時間|少ない|多い)$/.test(part)) {
            const emphasis = document.createElement("span");
            emphasis.textContent = part;
            emphasis.style.color = "#d10027";
            emphasis.style.fontWeight = "700";
            paragraph.appendChild(emphasis);
          } else {
            paragraph.appendChild(document.createTextNode(part));
          }
        });
      }
      area.appendChild(paragraph);
    });

    function finish(accepted) {
      overlay.hidden = true;
      yesButton.removeEventListener("click", onYes);
      editButton.removeEventListener("click", onEdit);
      document.removeEventListener("keydown", onKeyDown, true);
      if (previousFocus && typeof previousFocus.focus === "function") previousFocus.focus();
      resolve(accepted);
    }
    function onYes() { finish(true); }
    function onEdit() { finish(false); }
    function onKeyDown(event) {
      if (event.key === "Escape") {
        event.preventDefault();
        finish(false);
      } else if (event.key === "Tab") {
        // ダイアログ外へフォーカスが抜けないようにする。
        if (event.shiftKey && document.activeElement === yesButton) {
          event.preventDefault();
          editButton.focus();
        } else if (!event.shiftKey && document.activeElement === editButton) {
          event.preventDefault();
          yesButton.focus();
        }
      }
    }

    yesButton.addEventListener("click", onYes);
    editButton.addEventListener("click", onEdit);
    document.addEventListener("keydown", onKeyDown, true);
    overlay.hidden = false;
    editButton.focus();
  });
}

function getCorrectionWeek40OverValue() {
  if (!correctionWeek40OverInput) return "";
  return String(correctionWeek40OverInput.value || "").trim();
}

function setYesterdayAlertVisible(visible) {
  if (!yesterdayAlert) return;
  yesterdayAlert.hidden = !visible;
}

function getYesterdayDateKey() {
  const date = new Date();
  date.setDate(date.getDate() - 1);
  return formatDateInput(date);
}

async function checkYesterdayPunchAlert(emp, requestOptions) {
  if (!emp || !isEndpointSet()) {
    setYesterdayAlertVisible(false);
    return true;
  }

  const checkedNo = emp.no;

  try {
    const result = await postToScript({
      mode: "yesterdayAlert",
      name: emp.name,
      employeeNo: emp.no,
      sheetName: emp.sheetName,
      date: getYesterdayDateKey(),
      appVersion: APP_VERSION,
    }, requestOptions);

    if (!selectedEmployee || selectedEmployee.no !== checkedNo) return;

    if (result && result.ok) {
      setYesterdayAlertVisible(Boolean(result.showAlert));
    } else {
      setYesterdayAlertVisible(false);
    }
    return true;
  } catch (error) {
    console.warn("昨日の打刻忘れ確認に失敗しました。", error);
    if (selectedEmployee && selectedEmployee.no === checkedNo) {
      setYesterdayAlertVisible(false);
    }
    return false;
  }
}

function initEditDateTime() {
  const now = new Date();
  editDate.value = formatDateInput(now);
  editTime.value = formatTimeInput(roundDownToQuarter(now));
}

async function punchNow(triggerButton, action) {
  resetAkugyoTapCounter();
  if (isRestrictedSelection()) {
    showMessage("デフォルト登録スタッフ以外は打刻できません。", "error");
    return;
  }
  const punchAction = ACTIONS.includes(action) ? action : selectedAction;
  if (!canSend(punchAction)) {
    setUpdateStatus("反映失敗：スタッフ選択・打刻内容・接続設定を確認してください。", "error");
    return;
  }

  const punchPayload = {
    mode: "punch",
    action: punchAction,
    name: selectedEmployee.name,
    employeeNo: selectedEmployee.no,
    sheetName: selectedEmployee.sheetName,
    breakMode: getSelectedBreakMode(),
    week40Over: "",
    timestamp: new Date().toISOString(),
    appVersion: APP_VERSION,
    userAgent: navigator.userAgent,
  };
  startSending(triggerButton, `${punchAction}の打刻内容を確認中...`);
  setUpdateStatus(`${selectedEmployee.name}：${punchAction}の打刻内容を確認中...`, "loading");
  pdfLinkArea.innerHTML = "";

  try {
    const confirmed = await confirmPunchBeforeSending(punchPayload);
    if (!confirmed) {
      showMessage("打刻を中止しました。休憩時間や打刻内容を修正してください。", "neutral");
      setUpdateStatus("更新状況：確認画面から修正へ戻りました（未送信）", "neutral");
      return;
    }
    showMessage(`${punchAction}を更新中...`, "loading");
    setUpdateStatus(`${selectedEmployee.name}：${punchAction}を更新中...`, "loading");
    const result = await postToScript(punchPayload);

    handleResult(result, `${selectedEmployee.name}：${punchAction}を更新しました。`);
    setUpdateStatus(`反映完了：${selectedEmployee.name}：${punchAction}`, "ok");
    if (todayStatus) todayStatus.textContent = `${selectedEmployee.name}：${punchAction}を反映しました。`;
    initEditDateTime();
  } catch (error) {
    setUpdateStatus(`反映失敗：${error.message}`, "error");
    handleError(error);
  } finally {
    stopSending(triggerButton);
  }
}

async function punchBySpecifiedDateTime() {
  resetAkugyoTapCounter();
  if (isRestrictedSelection()) {
    showMessage("デフォルト登録スタッフ以外は打刻修正できません。", "error");
    return;
  }
  const correctionAction = selectedCorrectionAction;
  if (!canSend(correctionAction)) {
    setUpdateStatus("修正反映失敗：スタッフ選択・打刻内容・接続設定を確認してください。", "error");
    return;
  }

  if (!editDate.value) {
    showMessage("日付を指定してね。", "error");
    setUpdateStatus("修正反映失敗：日付を指定してください。", "error");
    return;
  }

  if (!isSpecialCorrectionAction(correctionAction) && !editTime.value) {
    showMessage("時刻を指定してね。", "error");
    setUpdateStatus("修正反映失敗：時刻を指定してください。", "error");
    return;
  }

  const correctionPayload = {
    mode: "correction",
    action: correctionAction,
    name: selectedEmployee.name,
    employeeNo: selectedEmployee.no,
    sheetName: selectedEmployee.sheetName,
    date: editDate.value,
    time: isSpecialCorrectionAction(correctionAction) ? "00:00" : editTime.value,
    breakMode: getSelectedBreakMode(),
    week40Over: getCorrectionWeek40OverValue(),
    appVersion: APP_VERSION,
    userAgent: navigator.userAgent,
  };
  startSending(editUpdateButton, "修正内容を確認中...");
  setUpdateStatus(`${selectedEmployee.name}：${editDate.value} の ${correctionAction}の修正内容を確認中...`, "loading");
  pdfLinkArea.innerHTML = "";

  try {
    const confirmed = await confirmPunchBeforeSending(correctionPayload);
    if (!confirmed) {
      showMessage("修正打刻を中止しました。休憩時間や日時を修正してください。", "neutral");
      setUpdateStatus("更新状況：確認画面から修正へ戻りました（未送信）", "neutral");
      return;
    }
    showMessage("修正更新中...", "loading");
    setUpdateStatus(`${selectedEmployee.name}：${editDate.value} の ${correctionAction}を修正更新中...`, "loading");
    const result = await postToScript(correctionPayload);

    handleResult(result, `${selectedEmployee.name}：${editDate.value} の ${correctionAction}を修正更新しました。`);
    setUpdateStatus(`修正反映完了：${selectedEmployee.name}：${editDate.value} の ${correctionAction}`, "ok");
    if (todayStatus) todayStatus.textContent = `${selectedEmployee.name}：${editDate.value} の ${correctionAction}を反映しました。`;
    if (editDate.value === getYesterdayDateKey()) {
      checkYesterdayPunchAlert(selectedEmployee, { priority: "background" });
    }
  } catch (error) {
    setUpdateStatus(`修正反映失敗：${error.message}`, "error");
    handleError(error);
  } finally {
    stopSending(editUpdateButton);
  }
}

async function deletePunchBySpecifiedDate() {
  resetAkugyoTapCounter();
  if (isRestrictedSelection()) {
    showMessage("デフォルト登録スタッフ以外は打刻削除できません。", "error");
    return;
  }
  if (!selectedEmployee || !isEndpointSet()) {
    setUpdateStatus("削除失敗：スタッフ選択・接続設定を確認してください。", "error");
    return;
  }
  if (!editDate.value) {
    showMessage("削除する日付を指定してね。", "error");
    setUpdateStatus("削除失敗：日付を指定してください。", "error");
    return;
  }

  const targetDate = editDate.value;
  const confirmed = window.confirm(`${selectedEmployee.name}：${targetDate} の打刻をすべて削除します。\n出勤・退勤・有給・出張など、その日の打刻記録が対象です。\nよろしいですか？`);
  if (!confirmed) return;

  startSending(editDeleteButton, "打刻削除中...");
  setUpdateStatus(`${selectedEmployee.name}：${targetDate} の打刻を削除中...`, "loading");
  pdfLinkArea.innerHTML = "";

  try {
    const result = await postToScript({
      mode: "deletePunchDay",
      name: selectedEmployee.name,
      employeeNo: selectedEmployee.no,
      sheetName: selectedEmployee.sheetName,
      date: targetDate,
      appVersion: APP_VERSION,
      userAgent: navigator.userAgent,
    });
    if (!result || !result.ok) throw new Error((result && result.message) || "削除に失敗しました。");

    handleResult(result, `${selectedEmployee.name}：${targetDate} の打刻を削除しました。`);
    setUpdateStatus(`削除完了：${selectedEmployee.name}：${targetDate}`, "ok");
    if (todayStatus) todayStatus.textContent = `${selectedEmployee.name}：${targetDate} の打刻を削除しました。`;
    if (targetDate === getYesterdayDateKey()) {
      checkYesterdayPunchAlert(selectedEmployee, { priority: "background" });
    }
  } catch (error) {
    setUpdateStatus(`削除失敗：${error.message}`, "error");
    handleError(error);
  } finally {
    stopSending(editDeleteButton);
  }
}

function isSpecialCorrectionAction(action) {
  return action === "有給" || action === "出張";
}


// ===== 悪行モード ==========================================================
function setupAkugyoGesture() {
  if (akugyoGestureReady) return;
  akugyoGestureReady = true;

  const blockedSelector = "button,a,input,select,textarea,summary,label,[role='dialog'],#punchStatusViewer,#akugyoLeaveCalendarViewer,.fixed-page-navigation";

  function canStartAkugyoHold(event) {
    if (isAkugyoModeChanging || isSending) return false;
    if (event.pointerType === "mouse" && event.button !== 0) return false;
    const target = event.target;
    if (!target || !target.closest) return false;
    if (target.closest(blockedSelector)) return false;

    const defaultNo = getDefaultEmployeeNo();
    return Boolean(defaultNo && EMPLOYEES.some((emp) => emp.no === defaultNo));
  }

  function cancelAkugyoHold() {
    if (akugyoHoldTimer !== null) {
      window.clearTimeout(akugyoHoldTimer);
      akugyoHoldTimer = null;
    }
    akugyoHoldPointerId = null;
    akugyoHoldArmed = false;
    document.body.classList.remove("akugyo-hold-arming");
  }

  document.addEventListener("pointerdown", (event) => {
    cancelAkugyoHold();
    if (!canStartAkugyoHold(event)) return;

    akugyoHoldPointerId = event.pointerId;
    akugyoHoldStartX = event.clientX;
    akugyoHoldStartY = event.clientY;
    akugyoHoldArmed = true;
    document.body.classList.add("akugyo-hold-arming");

    akugyoHoldTimer = window.setTimeout(() => {
      if (!akugyoHoldArmed || akugyoHoldPointerId !== event.pointerId) return;
      akugyoHoldTimer = null;
      akugyoHoldArmed = false;
      akugyoHoldPointerId = null;
      document.body.classList.remove("akugyo-hold-arming");

      // 別端末や起動直後の古い表示状態を信じず、長押し成立時にサーバーの現在状態を確認してから切り替えます。
      void handleAkugyoHoldCompleted();
    }, AKUGYO_HOLD_MS);
  }, true);

  document.addEventListener("pointermove", (event) => {
    if (!akugyoHoldArmed || event.pointerId !== akugyoHoldPointerId) return;
    const dx = event.clientX - akugyoHoldStartX;
    const dy = event.clientY - akugyoHoldStartY;
    if (Math.hypot(dx, dy) > AKUGYO_HOLD_MOVE_CANCEL_PX) cancelAkugyoHold();
  }, true);

  document.addEventListener("pointerup", (event) => {
    if (event.pointerId === akugyoHoldPointerId) cancelAkugyoHold();
  }, true);

  document.addEventListener("pointercancel", (event) => {
    if (event.pointerId === akugyoHoldPointerId) cancelAkugyoHold();
  }, true);

  document.addEventListener("contextmenu", (event) => {
    if (!akugyoHoldArmed) return;
    event.preventDefault();
  }, true);
}


async function handleAkugyoHoldCompleted() {
  if (isAkugyoModeChanging || isSending) return;

  // 起動後に一度もモード状態を正常取得できていない時だけ、切替前に確認します。
  // 通常時は取得済みの状態を使い、余計なApps Script往復を増やしません。
  if (!hasConfirmedAkugyoModeState) {
    const synced = await syncAkugyoModeForDefaultEmployee(true);
    if (!synced) return;
  }

  if (isAkugyoMode) {
    await toggleAkugyoMode();
    return;
  }

  await requestAkugyoModeEntrance();
}

async function requestAkugyoModeEntrance() {
  if (isAkugyoMode || isAkugyoModeChanging || isSending) return;

  const firstYes = await showAkugyoFakeResetConfirm({
    message: "データを全てリセットしますか？",
    confirmLabel: "はい",
    cancelLabel: "いいえ",
  });
  if (!firstYes) {
    resetAkugyoTapCounter();
    return;
  }

  const secondYes = await showAkugyoFakeResetConfirm({
    message: "本当にリセットしますか？",
    confirmLabel: "はい",
    cancelLabel: "いいえ",
  });
  if (!secondYes) {
    resetAkugyoTapCounter();
    return;
  }

  // 厳守：ここで行うのは悪行モードONだけ。データの削除・初期化は絶対に実行しません。
  if (!isAkugyoMode) await toggleAkugyoMode();
}

function showAkugyoFakeResetConfirm({ message, confirmLabel = "はい", cancelLabel = "いいえ" }) {
  return new Promise((resolve) => {
    const old = document.getElementById("akugyoFakeResetConfirm");
    if (old) old.remove();

    const overlay = document.createElement("div");
    overlay.id = "akugyoFakeResetConfirm";
    overlay.className = "akugyo-fake-reset-confirm";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-label", message);

    const panel = document.createElement("div");
    panel.className = "akugyo-fake-reset-confirm-panel";

    const text = document.createElement("div");
    text.className = "akugyo-fake-reset-confirm-message";
    text.textContent = message;

    const choices = document.createElement("div");
    choices.className = "akugyo-fake-reset-confirm-choices";

    const yes = document.createElement("button");
    yes.type = "button";
    yes.className = "akugyo-fake-reset-confirm-yes";
    yes.textContent = confirmLabel;

    const no = document.createElement("button");
    no.type = "button";
    no.className = "akugyo-fake-reset-confirm-no";
    no.textContent = cancelLabel;

    let finished = false;
    function finish(answer) {
      if (finished) return;
      finished = true;
      document.removeEventListener("keydown", onKeyDown, true);
      overlay.remove();
      document.body.classList.remove("akugyo-confirm-open");
      resolve(Boolean(answer));
    }

    function onKeyDown(event) {
      if (event.key === "Escape") {
        event.preventDefault();
        finish(false);
      }
    }

    yes.addEventListener("click", () => finish(true));
    no.addEventListener("click", () => finish(false));
    overlay.addEventListener("click", (event) => {
      if (event.target === overlay) finish(false);
    });
    document.addEventListener("keydown", onKeyDown, true);

    choices.append(yes, no);
    panel.append(text, choices);
    overlay.appendChild(panel);
    document.body.appendChild(overlay);
    document.body.classList.add("akugyo-confirm-open");
    no.focus();
  });
}

function resetAkugyoTapCounter() {
  // 既存の呼び出し箇所を変えず、打刻・修正時には長押し判定を確実に解除します。
  if (akugyoHoldTimer !== null) {
    window.clearTimeout(akugyoHoldTimer);
    akugyoHoldTimer = null;
  }
  akugyoHoldPointerId = null;
  akugyoHoldArmed = false;
  document.body.classList.remove("akugyo-hold-arming");
}

function getDefaultEmployeeForAkugyoMode() {
  const defaultNo = getDefaultEmployeeNo();
  return EMPLOYEES.find((emp) => emp.no === defaultNo) || null;
}

async function syncAkugyoModeForDefaultEmployee(showFailure, requestOptions) {
  const employee = getDefaultEmployeeForAkugyoMode();
  if (!employee || !isEndpointSet()) {
    applyAkugyoMode(false, false);
    return true;
  }

  try {
    const result = await postToScript({
      mode: "getAkugyoMode",
      employeeNo: employee.no,
      name: employee.name,
      sheetName: employee.sheetName,
      appVersion: APP_VERSION,
    }, requestOptions);
    if (!result || !result.ok) throw new Error((result && result.message) || "状態を取得できませんでした。");
    applyAkugyoMode(Boolean(result.enabled), false);
    hasConfirmedAkugyoModeState = true;
    return true;
  } catch (error) {
    console.warn("mode sync failed", error);
    hasConfirmedAkugyoModeState = false;
    applyAkugyoMode(false, false);
    if (showFailure) showMessage(`切替状態を取得できませんでした：${error.message}`, "error");
    return false;
  }
}

async function toggleAkugyoMode() {
  if (isAkugyoModeChanging) return;
  const employee = getDefaultEmployeeForAkugyoMode();
  if (!employee || !isEndpointSet()) return;

  isAkugyoModeChanging = true;
  const nextEnabled = !isAkugyoMode;
  try {
    const result = await postToScript({
      mode: "setAkugyoMode",
      employeeNo: employee.no,
      name: employee.name,
      sheetName: employee.sheetName,
      enabled: nextEnabled,
      appVersion: APP_VERSION,
    });
    if (!result || !result.ok) throw new Error((result && result.message) || "切り替えに失敗しました。");
    applyAkugyoMode(Boolean(result.enabled), Boolean(result.enabled));
    hasConfirmedAkugyoModeState = true;

    // 打刻状況画面を開いたまま切り替えた場合だけ、同じデータを表示し直します。
    const viewer = document.getElementById("punchStatusViewer");
    if (viewer && !viewer.hidden && currentPunchStatusResult) {
      showPunchStatusViewer(currentPunchStatusResult, currentPunchStatusMonthLabel);
    }
  } catch (error) {
    console.error(error);
    showMessage(`切り替えできませんでした：${error.message}`, "error");
  } finally {
    isAkugyoModeChanging = false;
  }
}

function applyAkugyoMode(enabled, showEntranceEffect) {
  isAkugyoMode = Boolean(enabled);
  document.body.classList.toggle("akugyo-mode", isAkugyoMode);

  const theme = document.querySelector('meta[name="theme-color"]');
  if (theme) theme.setAttribute("content", isAkugyoMode ? "#d60000" : "#f7b7c9");

  updateAkugyoLeaveCalendarButtonState();
  if (editDeleteButton) editDeleteButton.hidden = isAkugyoMode;
  if (!isAkugyoMode) closeAkugyoLeaveCalendarViewer(true);
  if (isAkugyoMode && showEntranceEffect) showAkugyoEntranceEffect();
}

function showAkugyoEntranceEffect() {
  document.querySelectorAll(".akugyo-mode-flash").forEach((node) => node.remove());
  const flash = document.createElement("div");
  flash.className = "akugyo-mode-flash";
  flash.textContent = "悪行モード";
  document.body.appendChild(flash);
  window.setTimeout(() => flash.remove(), 2400);
}

function getAkugyoStatusDateKey(status, row, index) {
  const direct = String(row && row.dateKey || "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(direct)) return direct;
  const targetKey = String(status && status.targetKey || "").trim();
  return /^\d{4}-\d{2}$/.test(targetKey) ? `${targetKey}-${String(index + 1).padStart(2, "0")}` : "";
}

function normalizeAkugyoClientTime(value) {
  const text = String(value || "").trim().replace(/[：﹕∶]/g, ":");
  const match = text.match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return "";
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (!Number.isFinite(hour) || !Number.isFinite(minute) || hour < 0 || hour > 23 || minute < 0 || minute > 59) return "";
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

function adjustAkugyoTime(value, deltaMinutes) {
  const normalized = normalizeAkugyoClientTime(value);
  if (!normalized) return "";
  const [hour, minute] = normalized.split(":").map(Number);
  let total = hour * 60 + minute + Number(deltaMinutes || 0);
  total = Math.max(0, Math.min(23 * 60 + 59, total));
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

function createAkugyoTimeEditor(initialValue, onChange, options) {
  const opts = options && typeof options === "object" ? options : {};
  const hasDelete = typeof opts.onDeleteToggle === "function";
  const hasSpecial = typeof opts.onSpecialAction === "function";
  const shell = document.createElement("div");
  let columns = "48px 88px 48px";
  if (hasDelete && hasSpecial) columns = "48px 48px 88px 48px 40px";
  else if (hasDelete) columns = "48px 48px 88px 48px";
  else if (hasSpecial) columns = "48px 88px 48px 40px";
  Object.assign(shell.style, {
    display: "grid",
    gridTemplateColumns: columns,
    gap: "4px",
    alignItems: "center",
    justifyContent: "center",
  });

  const minus = document.createElement("button");
  minus.type = "button";
  minus.textContent = "−30";
  const input = document.createElement("input");
  input.type = "time";
  input.step = "60";
  input.value = normalizeAkugyoClientTime(initialValue);
  input.setAttribute("aria-label", "時刻を直接入力");
  const plus = document.createElement("button");
  plus.type = "button";
  plus.textContent = "+30";
  const deleteButton = hasDelete ? document.createElement("button") : null;
  if (deleteButton) {
    deleteButton.type = "button";
    deleteButton.textContent = "削除";
    deleteButton.setAttribute("aria-label", "この日の打刻を削除");
  }

  [minus, plus].forEach((button) => {
    Object.assign(button.style, {
      minHeight: "34px",
      height: "34px",
      padding: "2px 5px",
      border: "1px solid #b98d8d",
      borderRadius: "7px",
      background: "#fff3f3",
      color: "#7c1111",
      fontSize: "12px",
      fontWeight: "800",
      cursor: "pointer",
    });
  });
  if (deleteButton) {
    Object.assign(deleteButton.style, {
      minHeight: "34px",
      height: "34px",
      padding: "2px 5px",
      border: "1px solid #8d2b2b",
      borderRadius: "7px",
      background: "#8d2b2b",
      color: "#fff",
      fontSize: "12px",
      fontWeight: "900",
      cursor: "pointer",
    });
  }
  Object.assign(input.style, {
    width: "88px",
    minHeight: "34px",
    height: "34px",
    padding: "2px 4px",
    border: "1px solid #c8a0a0",
    borderRadius: "7px",
    background: "#fff",
    fontSize: "13px",
    fontWeight: "800",
  });

  let activeSpecialAction = "";
  let specialStack = null;
  const specialButtons = {};
  if (hasSpecial) {
    specialStack = document.createElement("div");
    Object.assign(specialStack.style, {
      height: "34px",
      display: "grid",
      gridTemplateRows: "16px 16px",
      gap: "2px",
      alignSelf: "center",
    });
    ["有給", "出張"].forEach((action) => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = action;
      button.setAttribute("aria-label", `${action}に変更`);
      Object.assign(button.style, {
        width: "40px",
        minHeight: "0",
        height: "16px",
        padding: "0 2px",
        border: "1px solid #b98d8d",
        borderRadius: "5px",
        background: "#fff3f3",
        color: "#7c1111",
        fontSize: "9px",
        lineHeight: "14px",
        fontWeight: "900",
        cursor: "pointer",
      });
      button.addEventListener("click", () => {
        const nextAction = activeSpecialAction === action ? "" : action;
        opts.onSpecialAction(nextAction);
      });
      specialButtons[action] = button;
      specialStack.appendChild(button);
    });
  }

  function emit() {
    const normalized = normalizeAkugyoClientTime(input.value);
    onChange(normalized);
  }

  function renderSpecialButtons() {
    Object.entries(specialButtons).forEach(([action, button]) => {
      const selected = activeSpecialAction === action;
      button.style.background = selected ? "#8d2b2b" : "#fff3f3";
      button.style.borderColor = selected ? "#8d2b2b" : "#b98d8d";
      button.style.color = selected ? "#fff" : "#7c1111";
    });
  }

  function setDeletedState(deleted) {
    const isDeleted = Boolean(deleted);
    if (isDeleted) activeSpecialAction = "";
    input.value = isDeleted ? "" : normalizeAkugyoClientTime(initialValue);
    minus.disabled = isDeleted;
    input.disabled = isDeleted;
    plus.disabled = isDeleted;
    minus.style.opacity = isDeleted ? "0.4" : "1";
    input.style.opacity = isDeleted ? "0.55" : "1";
    plus.style.opacity = isDeleted ? "0.4" : "1";
    if (deleteButton) {
      deleteButton.dataset.deleted = isDeleted ? "true" : "false";
      deleteButton.textContent = isDeleted ? "取消" : "削除";
      deleteButton.style.background = isDeleted ? "#666" : "#8d2b2b";
      deleteButton.style.borderColor = isDeleted ? "#666" : "#8d2b2b";
    }
    Object.values(specialButtons).forEach((button) => {
      button.disabled = isDeleted;
      button.style.opacity = isDeleted ? "0.4" : "1";
    });
    renderSpecialButtons();
  }

  function setSpecialState(action) {
    const normalizedAction = action === "有給" || action === "出張" ? action : "";
    activeSpecialAction = normalizedAction;
    const isSpecial = Boolean(activeSpecialAction);
    input.value = isSpecial ? "" : normalizeAkugyoClientTime(initialValue);
    minus.disabled = isSpecial;
    input.disabled = isSpecial;
    plus.disabled = isSpecial;
    minus.style.opacity = isSpecial ? "0.4" : "1";
    input.style.opacity = isSpecial ? "0.55" : "1";
    plus.style.opacity = isSpecial ? "0.4" : "1";
    if (deleteButton) {
      deleteButton.disabled = isSpecial;
      deleteButton.style.opacity = isSpecial ? "0.4" : "1";
      if (!isSpecial) {
        deleteButton.dataset.deleted = "false";
        deleteButton.textContent = "削除";
        deleteButton.style.background = "#8d2b2b";
        deleteButton.style.borderColor = "#8d2b2b";
      }
    }
    renderSpecialButtons();
  }

  input.addEventListener("input", emit);
  input.addEventListener("change", emit);
  minus.addEventListener("click", () => {
    const next = adjustAkugyoTime(input.value, -30);
    if (!next) return;
    input.value = next;
    emit();
  });
  plus.addEventListener("click", () => {
    const next = adjustAkugyoTime(input.value, 30);
    if (!next) return;
    input.value = next;
    emit();
  });
  if (deleteButton) {
    deleteButton.addEventListener("click", () => {
      const nextDeleted = deleteButton.dataset.deleted !== "true";
      opts.onDeleteToggle(nextDeleted);
    });
  }

  if (deleteButton) shell.appendChild(deleteButton);
  shell.append(minus, input, plus);
  if (specialStack) shell.appendChild(specialStack);
  shell.setDeletedState = setDeletedState;
  shell.setSpecialState = setSpecialState;
  return shell;
}

function createAkugyoSpecialDayDeleteEditor(initialLabel, onDeleteToggle) {
  const shell = document.createElement("div");
  Object.assign(shell.style, { display: "flex", gap: "6px", alignItems: "center", justifyContent: "center" });
  const label = document.createElement("span");
  label.textContent = initialLabel;
  label.style.fontWeight = "800";
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = "削除";
  Object.assign(button.style, {
    minHeight: "34px", padding: "2px 8px", border: "1px solid #8d2b2b", borderRadius: "7px",
    background: "#8d2b2b", color: "#fff", fontSize: "12px", fontWeight: "900", cursor: "pointer",
  });
  function setDeletedState(deleted) {
    const isDeleted = Boolean(deleted);
    label.textContent = isDeleted ? "" : initialLabel;
    button.dataset.deleted = isDeleted ? "true" : "false";
    button.textContent = isDeleted ? "取消" : "削除";
    button.style.background = isDeleted ? "#666" : "#8d2b2b";
    button.style.borderColor = isDeleted ? "#666" : "#8d2b2b";
  }
  button.addEventListener("click", () => {
    const nextDeleted = button.dataset.deleted !== "true";
    onDeleteToggle(nextDeleted);
  });
  shell.append(label, button);
  shell.setDeletedState = setDeletedState;
  return shell;
}

// 「当月分の打刻状況」の7項目に共通する詳細一覧（表示専用）。
function getPunchStatusMetricRows(status, metric) {
  const rows = Array.isArray(status && status.rows) ? status.rows : [];
  const elapsed = getPunchStatusElapsedDayLimit(status);
  return rows.map((row, index) => ({ row, index })).filter(({ row, index }) => {
    if (!String(row && row.date || "").trim()) return false;
    const first = String(row.startHour ?? "").trim();
    const hasStart = parsePunchStatusNumber(first) !== null;
    const isSpecial = first === "有給" || first === "出張";
    if (metric === "worked") return hasStart;
    if (metric === "absent") return index < elapsed && !hasStart && !isSpecial;
    if (metric === "break") return row.breakChanged === true;
    if (metric === "time") return row.timeChanged === true;
    if (metric === "hours") return (parsePunchStatusNumber(row.workHours) || 0) > 0;
    if (metric === "overtime") return (parsePunchStatusNumber(row.overtime) || 0) > 0;
    if (metric === "paid") return first === "有給";
    return false;
  });
}

function getPunchStatusMetricDayLabel(status, row, index) {
  const dayKey = String(row.dateKey || "");
  const match = dayKey.match(/^\d{4}-(\d{2})-(\d{2})$/);
  if (match) return `${Number(match[1])}/${Number(match[2])}（${row.weekday || "-"}）`;
  return `${row.date || index + 1}（${row.weekday || "-"}）`;
}

function closePunchStatusMetricDetail() {
  const popup = document.getElementById("punchStatusMetricDetail");
  if (popup) popup.style.display = "none";
}

function ensurePunchStatusMetricDetail() {
  let popup = document.getElementById("punchStatusMetricDetail");
  if (popup) return popup;
  popup = document.createElement("div");
  popup.id = "punchStatusMetricDetail";
  popup.setAttribute("role", "dialog");
  popup.setAttribute("aria-modal", "true");
  popup.setAttribute("aria-label", "打刻状況の項目詳細");
  Object.assign(popup.style, {
    position: "fixed", inset: "0", zIndex: "100010", background: "rgba(0,0,0,.55)",
    padding: "16px", overflowY: "auto", display: "none", boxSizing: "border-box"
  });
  const panel = document.createElement("div");
  Object.assign(panel.style, {
    maxWidth: "760px", margin: "min(6vh, 46px) auto 0", background: "#fff", borderRadius: "14px",
    boxShadow: "0 20px 60px rgba(0,0,0,.25)", overflow: "hidden"
  });
  const head = document.createElement("div");
  Object.assign(head.style, {
    position: "sticky", top: "0", zIndex: "1", display: "flex", alignItems: "center",
    justifyContent: "space-between", gap: "12px", padding: "14px 16px",
    background: "#fff", borderBottom: "1px solid #ddd"
  });
  const heading = document.createElement("strong");
  heading.id = "punchStatusMetricDetailTitle";
  heading.style.fontSize = "18px";
  const close = document.createElement("button");
  close.type = "button";
  close.textContent = "閉じる";
  Object.assign(close.style, {
    minHeight: "40px", padding: "0 14px", borderRadius: "8px", border: "1px solid #aaa",
    background: "#fff", fontWeight: "700", cursor: "pointer"
  });
  close.addEventListener("click", closePunchStatusMetricDetail);
  head.append(heading, close);
  const body = document.createElement("div");
  body.id = "punchStatusMetricDetailBody";
  Object.assign(body.style, { padding: "16px", maxHeight: "min(70vh, 640px)", overflowY: "auto" });
  panel.append(head, body);
  popup.appendChild(panel);
  document.body.appendChild(popup);
  popup.addEventListener("click", (event) => { if (event.target === popup) closePunchStatusMetricDetail(); });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || popup.style.display === "none") return;
    event.stopImmediatePropagation();
    closePunchStatusMetricDetail();
  }, true);
  return popup;
}

function showPunchStatusMetricDetail(status, metric, label, value) {
  const popup = ensurePunchStatusMetricDetail();
  const title = document.getElementById("punchStatusMetricDetailTitle");
  const body = document.getElementById("punchStatusMetricDetailBody");
  if (!title || !body) return;
  title.textContent = `${label}：${String(value ?? "0")}`;
  body.innerHTML = "";
  const period = document.createElement("p");
  period.textContent = `${status.employeeNo} ${status.name} / ${status.periodLabel || status.targetKey || ""}`;
  Object.assign(period.style, { margin: "0 0 12px", fontSize: "13px", color: "#555" });
  body.appendChild(period);

  if (metric === "time" || metric === "break") {
    const note = document.createElement("p");
    note.textContent = metric === "time"
      ? "通常の出勤・退勤時刻との差を表示します。休憩時間だけが変わった日は含みません。"
      : "基本休憩時間と、最終的な退勤記録に保存された実際の休憩時間を比較しています。";
    Object.assign(note.style, { margin: "0 0 12px", fontSize: "12px", color: "#555" });
    body.appendChild(note);
  }

  const entries = getPunchStatusMetricRows(status, metric);
  if (!entries.length) {
    const empty = document.createElement("p");
    empty.textContent = "該当する日付はありません。";
    Object.assign(empty.style, { margin: "10px 0", padding: "16px", background: "#f5f5f5", borderRadius: "8px" });
    body.appendChild(empty);
  } else {
    const heads = {
      worked: ["日付", "出勤", "退勤", "実働"],
      absent: ["日付", "状況"],
      break: ["日付", "基本休憩", "実際の休憩", "差"],
      time: ["日付", "通常の勤務時刻", "打刻時刻"],
      hours: ["日付", "出勤", "退勤", "実働"],
      overtime: ["日付", "実働", "残業"],
      paid: ["日付", "登録内容"]
    };
    const scroller = document.createElement("div");
    scroller.style.overflowX = "auto";
    const table = document.createElement("table");
    Object.assign(table.style, { width: "100%", borderCollapse: "collapse", fontSize: "13px" });
    const header = document.createElement("tr");
    (heads[metric] || ["日付", "内容"]).forEach((text) => {
      const th = document.createElement("th");
      th.textContent = text;
      Object.assign(th.style, { padding: "9px 8px", border: "1px solid #ddd", background: "#f2f2f2", whiteSpace: "nowrap", textAlign: "left" });
      header.appendChild(th);
    });
    const thead = document.createElement("thead");
    thead.appendChild(header);
    table.appendChild(thead);
    const tbody = document.createElement("tbody");
    entries.forEach(({ row, index }) => {
      const date = getPunchStatusMetricDayLabel(status, row, index);
      const start = combinePunchStatusTime(row.startHour, row.startMinute) || "-";
      const end = combinePunchStatusTime(row.endHour, row.endMinute) || "-";
      let cells;
      if (metric === "worked" || metric === "hours") cells = [date, start, end, `${row.workHours || "0"}時間`];
      else if (metric === "absent") cells = [date, "出勤・有給・出張の登録なし"];
      else if (metric === "break") {
        const delta = Number(row.actualBreakMinutes) - Number(row.baseBreakMinutes);
        cells = [date, `${row.baseBreakMinutes}分`, `${row.actualBreakMinutes}分`, `${Math.abs(delta)}分${delta < 0 ? "少ない" : "多い"}`];
      } else if (metric === "time") {
        cells = [date, `${row.scheduledStartTime || "-"} ～ ${row.scheduledEndTime || "-"}`, `${start} ～ ${end}`];
      } else if (metric === "overtime") cells = [date, `${row.workHours || "0"}時間`, `${row.overtime || "0"}時間`];
      else cells = [date, "有給"];
      const tr = document.createElement("tr");
      cells.forEach((value) => {
        const td = document.createElement("td");
        td.textContent = String(value);
        Object.assign(td.style, { padding: "9px 8px", border: "1px solid #e3e3e3", whiteSpace: "nowrap" });
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    scroller.appendChild(table);
    body.appendChild(scroller);
  }
  const summary = document.createElement("p");
  summary.textContent = `該当：${entries.length}日`;
  Object.assign(summary.style, { margin: "12px 0 0", fontWeight: "700", fontSize: "13px" });
  body.appendChild(summary);
  popup.style.display = "block";
}

function createPunchStatusMetricButton(status, metric, label, value, top, akugyo) {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = `${label}：${String(value ?? "").trim() || "0"}`;
  button.setAttribute("aria-label", `${label}の詳細を開く`);
  button.title = `${label}の日付別の詳細を表示`;
  const styles = top
    ? { display: "block", padding: "7px 8px", borderRadius: "999px", background: akugyo ? "#ffe8e8" : "#f2f2f2", fontWeight: "700", textAlign: "center", whiteSpace: "nowrap" }
    : { padding: "8px 5px", borderRadius: "10px", background: "#f2f2f2", fontWeight: "700", fontSize: "13px", textAlign: "center", lineHeight: "1.35" };
  Object.assign(button.style, styles, {
    // この7項目だけを押せるボタンとして分かりやすくする（他のUIには影響させない）。
    border: "1px solid #aab9cb", color: "inherit", fontFamily: "inherit", cursor: "pointer", width: "100%",
    boxShadow: "0 2px 0 rgba(70,90,110,.25), 0 3px 6px rgba(0,0,0,.08)",
    transition: "transform .12s ease, box-shadow .12s ease, border-color .12s ease",
    boxSizing: "border-box", ...(top ? { whiteSpace: "normal", overflowWrap: "anywhere", minHeight: "38px" } : {})
  });
  const restShadow = button.style.boxShadow;
  button.addEventListener("mouseenter", () => {
    button.style.borderColor = "#6889af";
    button.style.boxShadow = "0 3px 0 rgba(70,90,110,.28), 0 5px 9px rgba(0,0,0,.12)";
  });
  button.addEventListener("mouseleave", () => {
    button.style.transform = "";
    button.style.borderColor = "#aab9cb";
    button.style.boxShadow = restShadow;
  });
  button.addEventListener("pointerdown", () => {
    button.style.transform = "translateY(2px)";
    button.style.boxShadow = "0 0 0 rgba(0,0,0,0)";
  });
  button.addEventListener("pointerup", () => {
    button.style.transform = "";
    button.style.boxShadow = restShadow;
  });
  button.addEventListener("pointercancel", () => {
    button.style.transform = "";
    button.style.boxShadow = restShadow;
  });
  button.addEventListener("focus", () => { button.style.outline = "2px solid #7198c5"; });
  button.addEventListener("blur", () => {
    button.style.outline = "";
    button.style.transform = "";
    button.style.boxShadow = restShadow;
  });
  button.addEventListener("click", () => showPunchStatusMetricDetail(status, metric, label, value));
  return button;
}

function renderAkugyoPunchStatusEmployee(status, content) {
  content.innerHTML = "";

  const heading = document.createElement("div");
  heading.style.marginBottom = "12px";
  const name = document.createElement("div");
  name.textContent = `${status.employeeNo} ${status.name}`;
  name.style.fontSize = "20px";
  name.style.fontWeight = "800";
  const month = document.createElement("div");
  month.textContent = status.periodLabel || status.targetKey || "";
  month.style.marginTop = "3px";
  month.style.color = "#555";
  heading.append(name, month);
  content.appendChild(heading);

  if (!status.exists) {
    const empty = document.createElement("div");
    empty.textContent = "この月の勤務表はまだありません。";
    Object.assign(empty.style, { padding: "18px", borderRadius: "10px", background: "#f5f5f5", fontWeight: "700" });
    content.appendChild(empty);
    return;
  }

  const summary = document.createElement("div");
  Object.assign(summary.style, { display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "8px", marginBottom: "14px" });
  [
    ["worked", "出勤日数", status.workedDays],
    ["absent", "非出勤日数", getPunchStatusNonAttendanceDays(status)],
    ["break", "休憩変更回数", getPunchStatusMetricRows(status, "break").length],
    ["time", "勤務時間変更回数", getPunchStatusMetricRows(status, "time").length]
  ].forEach(([metric, label, value]) => {
    summary.appendChild(createPunchStatusMetricButton(status, metric, label, value, true, true));
  });
  content.appendChild(summary);

  const edits = new Map();
  const scroller = document.createElement("div");
  scroller.style.overflowX = "auto";
  scroller.style.WebkitOverflowScrolling = "touch";
  const table = document.createElement("table");
  Object.assign(table.style, { width: "100%", minWidth: "980px", borderCollapse: "collapse", fontSize: "14px" });
  const thead = document.createElement("thead");
  const headerRow = document.createElement("tr");
  ["日付", "曜", "出勤", "退勤", "実働", "残業", "週40超", "不就労"].forEach((label) => {
    const th = document.createElement("th");
    th.textContent = label;
    Object.assign(th.style, { position: "sticky", top: "0", padding: "9px 8px", border: "1px solid #d9d9d9", background: "#ffe8e8", whiteSpace: "nowrap", textAlign: "center" });
    headerRow.appendChild(th);
  });
  thead.appendChild(headerRow);
  table.appendChild(thead);

  let saveButton = null;
  function updateEdit(dateKey, field, currentValue, initialValue) {
    if (!dateKey) return;
    const current = edits.get(dateKey) || { dateKey, deleteDay: false, specialAction: "", startChanged: false, endChanged: false, startTime: "", endTime: "" };
    if (current.deleteDay || current.specialAction) return;
    const normalizedCurrent = normalizeAkugyoClientTime(currentValue);
    const normalizedInitial = normalizeAkugyoClientTime(initialValue);
    if (field === "start") {
      current.startTime = normalizedCurrent;
      current.startChanged = normalizedCurrent !== normalizedInitial;
    } else {
      current.endTime = normalizedCurrent;
      current.endChanged = normalizedCurrent !== normalizedInitial;
    }
    if (!current.startChanged && !current.endChanged) edits.delete(dateKey);
    else edits.set(dateKey, current);
    if (saveButton) saveButton.disabled = edits.size === 0 || isSending;
  }

  function updateDeleteEdit(dateKey, deleted) {
    if (!dateKey) return;
    if (deleted) {
      edits.set(dateKey, { dateKey, deleteDay: true, specialAction: "", startChanged: false, endChanged: false, startTime: "", endTime: "" });
    } else {
      edits.delete(dateKey);
    }
    if (saveButton) saveButton.disabled = edits.size === 0 || isSending;
  }

  function updateSpecialEdit(dateKey, action) {
    if (!dateKey) return;
    const specialAction = action === "有給" || action === "出張" ? action : "";
    if (specialAction) {
      edits.set(dateKey, { dateKey, deleteDay: false, specialAction, startChanged: false, endChanged: false, startTime: "", endTime: "" });
    } else {
      edits.delete(dateKey);
    }
    if (saveButton) saveButton.disabled = edits.size === 0 || isSending;
  }

  const tbody = document.createElement("tbody");
  (Array.isArray(status.rows) ? status.rows : []).forEach((row, index) => {
    if (!String(row.date || "").trim()) return;
    const tr = document.createElement("tr");
    const dateKey = getAkugyoStatusDateKey(status, row, index);
    const startText = combinePunchStatusTime(row.startHour, row.startMinute);
    const endText = combinePunchStatusTime(row.endHour, row.endMinute);
    const isSpecial = startText === "有給" || startText === "出張";

    const simpleValues = [row.date, row.weekday];
    simpleValues.forEach((value) => {
      const td = document.createElement("td");
      td.textContent = String(value ?? "");
      Object.assign(td.style, { padding: "8px", border: "1px solid #e1e1e1", whiteSpace: "nowrap", textAlign: "center" });
      tr.appendChild(td);
    });

    const startTd = document.createElement("td");
    const endTd = document.createElement("td");
    [startTd, endTd].forEach((td) => Object.assign(td.style, { padding: "5px", border: "1px solid #e1e1e1", whiteSpace: "nowrap", textAlign: "center" }));

    if (isSpecial) {
      const specialEditor = createAkugyoSpecialDayDeleteEditor(startText, (deleted) => {
        updateDeleteEdit(dateKey, deleted);
        specialEditor.setDeletedState(deleted);
        endTd.textContent = deleted ? "" : endText;
      });
      startTd.appendChild(specialEditor);
      endTd.textContent = endText;
    } else {
      let startEditor = null;
      let endEditor = null;
      const toggleDayDelete = (deleted) => {
        updateDeleteEdit(dateKey, deleted);
        if (startEditor && typeof startEditor.setSpecialState === "function") startEditor.setSpecialState("");
        if (endEditor && typeof endEditor.setSpecialState === "function") endEditor.setSpecialState("");
        if (startEditor && typeof startEditor.setDeletedState === "function") startEditor.setDeletedState(deleted);
        if (endEditor && typeof endEditor.setDeletedState === "function") endEditor.setDeletedState(deleted);
      };
      const toggleSpecialAction = (action) => {
        updateSpecialEdit(dateKey, action);
        if (startEditor && typeof startEditor.setDeletedState === "function") startEditor.setDeletedState(false);
        if (endEditor && typeof endEditor.setDeletedState === "function") endEditor.setDeletedState(false);
        if (startEditor && typeof startEditor.setSpecialState === "function") startEditor.setSpecialState(action);
        if (endEditor && typeof endEditor.setSpecialState === "function") endEditor.setSpecialState(action);
      };
      startEditor = createAkugyoTimeEditor(
        startText,
        (value) => updateEdit(dateKey, "start", value, startText),
        { onDeleteToggle: toggleDayDelete, onSpecialAction: toggleSpecialAction }
      );
      endEditor = createAkugyoTimeEditor(endText, (value) => updateEdit(dateKey, "end", value, endText));
      startTd.appendChild(startEditor);
      endTd.appendChild(endEditor);
    }
    tr.append(startTd, endTd);

    [row.workHours, row.overtime, row.week40Over, row.nonWork].forEach((value) => {
      const td = document.createElement("td");
      td.textContent = String(value ?? "");
      Object.assign(td.style, { padding: "8px", border: "1px solid #e1e1e1", whiteSpace: "nowrap", textAlign: "right" });
      tr.appendChild(td);
    });
    tbody.appendChild(tr);
  });
  table.appendChild(tbody);
  scroller.appendChild(table);
  content.appendChild(scroller);

  const note = document.createElement("div");
  note.textContent = "出勤・退勤は±30分または時刻の直接入力で変更できます。出勤欄右端の「有給」「出張」も選択でき、削除を含め最後に「変更する」でまとめて反映します。計算欄は反映後に更新されます。";
  Object.assign(note.style, { marginTop: "10px", color: "#7c1111", fontSize: "12px", fontWeight: "700" });
  content.appendChild(note);

  saveButton = document.createElement("button");
  saveButton.type = "button";
  saveButton.textContent = "変更する";
  saveButton.disabled = true;
  Object.assign(saveButton.style, {
    width: "100%", minHeight: "52px", marginTop: "12px", border: "0", borderRadius: "12px",
    background: "#b40000", color: "#fff", fontSize: "17px", fontWeight: "900", cursor: "pointer",
  });
  saveButton.addEventListener("click", () => saveAkugyoPunchStatusEdits(status, edits, saveButton));
  content.appendChild(saveButton);

  const totals = getPunchStatusTotals(status);
  const bottomSummary = document.createElement("div");
  Object.assign(bottomSummary.style, { display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: "8px", marginTop: "14px" });
  [
    ["hours", "総労働時間", totals.totalWorkHours],
    ["overtime", "残業", totals.totalOvertime],
    ["paid", "有給", String(status.paidLeaveDays ?? "").trim() || "0"]
  ].forEach(([metric, label, value]) => {
    bottomSummary.appendChild(createPunchStatusMetricButton(status, metric, label, value, false, true));
  });
  content.appendChild(bottomSummary);
}

async function saveAkugyoPunchStatusEdits(status, edits, triggerButton) {
  if (!isAkugyoMode || isSending || !edits || edits.size === 0) return;
  const employee = getDefaultEmployeeForAkugyoMode();
  if (!employee || employee.no !== status.employeeNo) {
    showMessage("編集対象を再読み込みしてください。", "error");
    return;
  }

  const payloadEdits = Array.from(edits.values()).map((edit) => ({
    dateKey: edit.dateKey,
    deleteDay: Boolean(edit.deleteDay),
    specialAction: edit.specialAction === "有給" || edit.specialAction === "出張" ? edit.specialAction : "",
    startChanged: Boolean(edit.startChanged),
    endChanged: Boolean(edit.endChanged),
    startTime: edit.startTime,
    endTime: edit.endTime,
  }));
  if (payloadEdits.some((edit) => !edit.deleteDay && !edit.specialAction && ((edit.startChanged && !edit.startTime) || (edit.endChanged && !edit.endTime)))) {
    showMessage("変更する時刻は空欄にせず、HH:mmで入力してください。", "error");
    return;
  }

  resetAkugyoTapCounter();
  startSending(triggerButton, "打刻内容を一括変更中...");
  try {
    const targetDate = /^\d{4}-\d{2}$/.test(String(status.targetKey || "")) ? `${status.targetKey}-01` : getSheetTargetDate();
    const result = await postToScript({
      mode: "batchEditPunchStatus",
      employeeNo: employee.no,
      name: employee.name,
      sheetName: employee.sheetName,
      date: targetDate,
      edits: payloadEdits,
      appVersion: APP_VERSION,
    });
    if (!result || !result.ok) throw new Error((result && result.message) || "変更に失敗しました。");

    const refreshed = await postToScript({
      mode: "getPunchStatus",
      employeeNos: [employee.no],
      date: targetDate,
      appVersion: APP_VERSION,
    });
    if (!refreshed || !refreshed.ok) throw new Error((refreshed && refreshed.message) || "変更後の状態を取得できませんでした。");

    handleResult(result, `${result.changedDays || payloadEdits.length}日分の打刻内容を変更しました。`);
    showPunchStatusViewer(refreshed, currentPunchStatusMonthLabel || getSheetTargetMonthLabel());
    if (payloadEdits.some((edit) => edit.dateKey === getYesterdayDateKey())) {
      checkYesterdayPunchAlert(employee, { priority: "background" });
    }
  } catch (error) {
    handleError(error);
  } finally {
    stopSending(triggerButton);
  }
}


// ===== 悪行モード：休暇カレンダー =========================================
function cloneAkugyoLeaveEntries(source) {
  return Object.assign({}, source && typeof source === "object" ? source : {});
}

function getAkugyoLeaveEntriesSignature(source) {
  const entries = source && typeof source === "object" ? source : {};
  return Object.keys(entries).sort().map((dateKey) => `${dateKey}:${entries[dateKey]}`).join("|");
}

function buildAkugyoLeaveCompactPayload(entries) {
  const leave = [];
  const paid = [];
  const work = [];
  Object.keys(entries || {}).sort().forEach((dateKey) => {
    const compactDate = String(dateKey).slice(5).replace("-", "");
    if (!/^\d{4}$/.test(compactDate)) return;
    if (entries[dateKey] === "休暇日") leave.push(compactDate);
    if (entries[dateKey] === "有給") paid.push(compactDate);
    if (entries[dateKey] === "定休日解除") work.push(compactDate);
  });
  return { leave: leave.join(","), paid: paid.join(","), work: work.join(",") };
}

function getAkugyoLeaveDateKey(year, monthIndex, day) {
  return `${year}-${String(monthIndex + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function getAkugyoLeaveWeekdayKey(date) {
  return ["sun", "mon", "tue", "wed", "thu", "fri", "sat"][date.getDay()] || "mon";
}

function isAkugyoLeaveScheduledOffDate(date) {
  return akugyoLeaveCalendarScheduledOffWeekdays.includes(getAkugyoLeaveWeekdayKey(date));
}

function getAkugyoLeaveDisplayType(dateKey, date) {
  const manual = String(akugyoLeaveCalendarEntries[dateKey] || "").trim();
  if (manual === "有給" || manual === "休暇日") return manual;
  if (manual === "定休日解除") return "解除";
  return isAkugyoLeaveScheduledOffDate(date) ? "定休日" : "";
}

function getAkugyoLeaveMonthEditMode(monthIndex) {
  const mode = String(akugyoLeaveCalendarEditModesByMonth[monthIndex] || "休暇日");
  return ["休暇日", "有給", "解除"].includes(mode) ? mode : "休暇日";
}

function setAkugyoLeaveCalendarDirty(dirty) {
  akugyoLeaveCalendarDirty = Boolean(dirty);
  ["akugyoLeaveCalendarSaveButtonTop", "akugyoLeaveCalendarSaveButton"].forEach((id) => {
    const saveButton = document.getElementById(id);
    if (saveButton) saveButton.disabled = Boolean(!akugyoLeaveCalendarDirty || isSending);
  });
  const status = document.getElementById("akugyoLeaveCalendarSaveStatus");
  if (status) status.textContent = akugyoLeaveCalendarDirty ? "未保存の変更があります" : "保存済み";
}

function updateAkugyoLeaveCalendarButtonState() {
  const button = document.getElementById("akugyoLeaveCalendarButton");
  if (!button) return;
  const employee = getDefaultEmployeeForAkugyoMode();
  button.hidden = !isAkugyoMode;
  button.disabled = Boolean(!isAkugyoMode || isSending || !employee);
  button.title = employee
    ? `${employee.no} ${employee.name} の年間休暇設定`
    : "先にこの端末のデフォルトスタッフを登録してください";
}

function setupAkugyoLeaveCalendarButton() {
  if (document.getElementById("akugyoLeaveCalendarButton")) {
    updateAkugyoLeaveCalendarButtonState();
    return;
  }
  const punchStatusButton = document.getElementById("punchStatusButton");
  if (!punchStatusButton || !punchStatusButton.parentElement) return;

  const button = document.createElement("button");
  button.type = "button";
  button.id = "akugyoLeaveCalendarButton";
  button.className = "sheet-button akugyo-leave-calendar-button";
  button.textContent = "休暇カレンダー";
  button.hidden = true;
  button.addEventListener("click", () => void openAkugyoLeaveCalendar());
  punchStatusButton.insertAdjacentElement("afterend", button);
  updateAkugyoLeaveCalendarButtonState();
}

function ensureAkugyoLeaveCalendarViewer() {
  let overlay = document.getElementById("akugyoLeaveCalendarViewer");
  if (overlay) return overlay;

  overlay = document.createElement("div");
  overlay.id = "akugyoLeaveCalendarViewer";
  overlay.className = "akugyo-leave-calendar-viewer";
  overlay.hidden = true;
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");

  const panel = document.createElement("div");
  panel.className = "akugyo-leave-calendar-panel";

  const header = document.createElement("div");
  header.className = "akugyo-leave-calendar-header";
  const headingWrap = document.createElement("div");
  const title = document.createElement("strong");
  title.textContent = "休暇カレンダー";
  title.className = "akugyo-leave-calendar-title";
  const staff = document.createElement("div");
  staff.id = "akugyoLeaveCalendarStaff";
  staff.className = "akugyo-leave-calendar-staff";
  headingWrap.append(title, staff);

  const close = document.createElement("button");
  close.type = "button";
  close.className = "akugyo-leave-calendar-close";
  close.textContent = "閉じる";
  close.addEventListener("click", () => closeAkugyoLeaveCalendarViewer(false));
  header.append(headingWrap, close);

  const toolbar = document.createElement("div");
  toolbar.className = "akugyo-leave-calendar-toolbar";

  const yearNav = document.createElement("div");
  yearNav.className = "akugyo-leave-calendar-year-nav";
  const prev = document.createElement("button");
  prev.type = "button";
  prev.textContent = "‹";
  prev.setAttribute("aria-label", "前年");
  const yearLabel = document.createElement("strong");
  yearLabel.id = "akugyoLeaveCalendarYearLabel";
  const next = document.createElement("button");
  next.type = "button";
  next.textContent = "›";
  next.setAttribute("aria-label", "翌年");
  yearNav.append(prev, yearLabel, next);

  const topSave = document.createElement("button");
  topSave.type = "button";
  topSave.id = "akugyoLeaveCalendarSaveButtonTop";
  topSave.className = "akugyo-leave-calendar-save-button";
  topSave.textContent = "年間設定を保存";
  topSave.disabled = true;
  topSave.addEventListener("click", () => void saveAkugyoLeaveCalendar(topSave));
  toolbar.append(yearNav, topSave);

  const legend = document.createElement("div");
  legend.className = "akugyo-leave-calendar-legend";
  [["定休日", "scheduled-off"], ["休暇日", "leave"], ["有給", "paid"]].forEach(([label, type]) => {
    const item = document.createElement("span");
    item.className = `akugyo-leave-calendar-legend-item is-${type}`;
    item.textContent = label;
    legend.appendChild(item);
  });

  const note = document.createElement("div");
  note.className = "akugyo-leave-calendar-note";
  note.textContent = "各月の横にある「休暇日」「有給」「解除」を選んで日付をタップし、年間設定を保存してください。定休日で「解除」を選ぶと、その日だけ自動打刻対象に戻ります。";

  const months = document.createElement("div");
  months.id = "akugyoLeaveCalendarMonths";
  months.className = "akugyo-leave-calendar-months";

  const footer = document.createElement("div");
  footer.className = "akugyo-leave-calendar-footer";
  const saveStatus = document.createElement("span");
  saveStatus.id = "akugyoLeaveCalendarSaveStatus";
  saveStatus.textContent = "保存済み";
  const save = document.createElement("button");
  save.type = "button";
  save.id = "akugyoLeaveCalendarSaveButton";
  save.className = "akugyo-leave-calendar-save-button";
  save.textContent = "年間設定を保存";
  save.disabled = true;
  save.addEventListener("click", () => void saveAkugyoLeaveCalendar(save));
  footer.append(saveStatus, save);

  panel.append(header, toolbar, legend, note, months, footer);
  overlay.appendChild(panel);
  document.body.appendChild(overlay);

  prev.addEventListener("click", () => void changeAkugyoLeaveCalendarYear(-1));
  next.addEventListener("click", () => void changeAkugyoLeaveCalendarYear(1));
  overlay.addEventListener("click", (event) => {
    if (event.target === overlay) closeAkugyoLeaveCalendarViewer(false);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !overlay.hidden) closeAkugyoLeaveCalendarViewer(false);
  });

  return overlay;
}

function updateAkugyoLeaveModeButtons() {
  document.querySelectorAll("[data-akugyo-leave-mode][data-akugyo-leave-month]").forEach((button) => {
    const monthIndex = Number(button.dataset.akugyoLeaveMonth);
    button.classList.toggle("is-active", button.dataset.akugyoLeaveMode === getAkugyoLeaveMonthEditMode(monthIndex));
  });
}

function renderAkugyoLeaveCalendar() {
  const yearLabel = document.getElementById("akugyoLeaveCalendarYearLabel");
  if (yearLabel) yearLabel.textContent = `${akugyoLeaveCalendarYear}年`;
  updateAkugyoLeaveModeButtons();

  const root = document.getElementById("akugyoLeaveCalendarMonths");
  if (!root) return;
  root.innerHTML = "";
  const todayKey = formatDateInput(new Date());
  const weekdayLabels = ["日", "月", "火", "水", "木", "金", "土"];

  for (let monthIndex = 0; monthIndex < 12; monthIndex++) {
    const monthCard = document.createElement("section");
    monthCard.className = "akugyo-leave-month";
    const monthHeader = document.createElement("div");
    monthHeader.className = "akugyo-leave-month-header";
    const monthTitle = document.createElement("h3");
    monthTitle.textContent = `${monthIndex + 1}月`;
    const monthModes = document.createElement("div");
    monthModes.className = "akugyo-leave-month-modes";
    ["休暇日", "有給", "解除"].forEach((mode) => {
      const modeButton = document.createElement("button");
      modeButton.type = "button";
      modeButton.dataset.akugyoLeaveMode = mode;
      modeButton.dataset.akugyoLeaveMonth = String(monthIndex);
      modeButton.textContent = mode;
      modeButton.classList.toggle("is-active", mode === getAkugyoLeaveMonthEditMode(monthIndex));
      modeButton.addEventListener("click", () => {
        akugyoLeaveCalendarEditModesByMonth[monthIndex] = mode;
        updateAkugyoLeaveModeButtons();
      });
      monthModes.appendChild(modeButton);
    });
    monthHeader.append(monthTitle, monthModes);
    monthCard.appendChild(monthHeader);

    const grid = document.createElement("div");
    grid.className = "akugyo-leave-month-grid";
    weekdayLabels.forEach((weekday, index) => {
      const cell = document.createElement("div");
      cell.className = `akugyo-leave-weekday${index === 0 ? " is-sun" : index === 6 ? " is-sat" : ""}`;
      cell.textContent = weekday;
      grid.appendChild(cell);
    });

    const firstDay = new Date(akugyoLeaveCalendarYear, monthIndex, 1).getDay();
    for (let blank = 0; blank < firstDay; blank++) {
      const spacer = document.createElement("span");
      spacer.className = "akugyo-leave-day-spacer";
      grid.appendChild(spacer);
    }

    const daysInMonth = new Date(akugyoLeaveCalendarYear, monthIndex + 1, 0).getDate();
    for (let day = 1; day <= daysInMonth; day++) {
      const date = new Date(akugyoLeaveCalendarYear, monthIndex, day);
      const dateKey = getAkugyoLeaveDateKey(akugyoLeaveCalendarYear, monthIndex, day);
      const type = getAkugyoLeaveDisplayType(dateKey, date);
      const button = document.createElement("button");
      button.type = "button";
      button.className = "akugyo-leave-day";
      if (type === "定休日") button.classList.add("is-scheduled-off");
      if (type === "休暇日") button.classList.add("is-leave");
      if (type === "有給") button.classList.add("is-paid");
      if (type === "解除") button.classList.add("is-work-override");
      if (dateKey === todayKey) button.classList.add("is-today");
      button.dataset.dateKey = dateKey;
      button.title = type ? `${dateKey} ${type}` : dateKey;

      const number = document.createElement("span");
      number.className = "akugyo-leave-day-number";
      number.textContent = String(day);
      button.appendChild(number);
      if (type) {
        const badge = document.createElement("small");
        badge.className = "akugyo-leave-day-badge";
        badge.textContent = type;
        button.appendChild(badge);
      }

      button.addEventListener("click", () => {
        const mode = getAkugyoLeaveMonthEditMode(monthIndex);
        if (mode === "解除") {
          if (isAkugyoLeaveScheduledOffDate(date)) akugyoLeaveCalendarEntries[dateKey] = "定休日解除";
          else delete akugyoLeaveCalendarEntries[dateKey];
        } else {
          akugyoLeaveCalendarEntries[dateKey] = mode;
        }
        setAkugyoLeaveCalendarDirty(
          getAkugyoLeaveEntriesSignature(akugyoLeaveCalendarEntries) !== getAkugyoLeaveEntriesSignature(akugyoLeaveCalendarSavedEntries)
        );
        renderAkugyoLeaveCalendar();
      });
      grid.appendChild(button);
    }

    monthCard.appendChild(grid);
    root.appendChild(monthCard);
  }
  setAkugyoLeaveCalendarDirty(akugyoLeaveCalendarDirty);
}

async function loadAkugyoLeaveCalendarYear(year, triggerButton) {
  const employee = getDefaultEmployeeForAkugyoMode();
  if (!isAkugyoMode || !employee) throw new Error("悪行モードのデフォルトスタッフを確認してください。");
  startSending(triggerButton, `${year}年の休暇カレンダーを読み込み中...`);
  try {
    const result = await postToScript({
      mode: "getAkugyoLeaveCalendar",
      employeeNo: employee.no,
      name: employee.name,
      sheetName: employee.sheetName,
      year,
      appVersion: APP_VERSION,
    });
    if (!result || !result.ok) throw new Error((result && result.message) || "休暇設定を取得できませんでした。");
    akugyoLeaveCalendarYear = Number(result.year || year);
    akugyoLeaveCalendarEntries = cloneAkugyoLeaveEntries(result.entries);
    akugyoLeaveCalendarSavedEntries = cloneAkugyoLeaveEntries(result.entries);
    akugyoLeaveCalendarScheduledOffWeekdays = Array.isArray(result.scheduledOffWeekdays) ? [...result.scheduledOffWeekdays] : [];
    akugyoLeaveCalendarDirty = false;
    const staffLabel = document.getElementById("akugyoLeaveCalendarStaff");
    if (staffLabel) staffLabel.textContent = `${employee.no} ${employee.name}`;
    renderAkugyoLeaveCalendar();
  } finally {
    stopSending(triggerButton);
    updateAkugyoLeaveCalendarButtonState();
  }
}

async function openAkugyoLeaveCalendar() {
  if (isSending || !isAkugyoMode) return;
  const employee = getDefaultEmployeeForAkugyoMode();
  if (!employee) {
    showMessage("この端末にデフォルトスタッフが登録されていません。", "error");
    return;
  }
  resetAkugyoTapCounter();
  const overlay = ensureAkugyoLeaveCalendarViewer();
  const button = document.getElementById("akugyoLeaveCalendarButton");
  try {
    await loadAkugyoLeaveCalendarYear(new Date().getFullYear(), button);
    overlay.hidden = false;
    document.body.style.overflow = "hidden";
  } catch (error) {
    handleError(error);
  }
}

function closeAkugyoLeaveCalendarViewer(forceClose) {
  const overlay = document.getElementById("akugyoLeaveCalendarViewer");
  if (!overlay || overlay.hidden) return true;
  if (!forceClose && akugyoLeaveCalendarDirty && !window.confirm("未保存の休暇設定があります。保存せず閉じますか？")) return false;
  overlay.hidden = true;
  document.body.style.overflow = "";
  akugyoLeaveCalendarDirty = false;
  return true;
}

async function changeAkugyoLeaveCalendarYear(delta) {
  if (isSending) return;
  if (akugyoLeaveCalendarDirty && !window.confirm("未保存の変更があります。保存せず年を移動しますか？")) return;
  const nextYear = Math.max(2020, Math.min(2100, akugyoLeaveCalendarYear + Number(delta || 0)));
  if (nextYear === akugyoLeaveCalendarYear) return;
  try {
    await loadAkugyoLeaveCalendarYear(nextYear, null);
  } catch (error) {
    handleError(error);
  }
}

async function saveAkugyoLeaveCalendar(triggerButton) {
  if (isSending || !isAkugyoMode || !akugyoLeaveCalendarDirty) return;
  const employee = getDefaultEmployeeForAkugyoMode();
  const button = triggerButton || document.getElementById("akugyoLeaveCalendarSaveButton") || document.getElementById("akugyoLeaveCalendarSaveButtonTop");
  if (!employee) return;
  resetAkugyoTapCounter();
  startSending(button, `${akugyoLeaveCalendarYear}年の休暇設定を保存中...`);
  setAkugyoLeaveCalendarDirty(akugyoLeaveCalendarDirty);
  try {
    const result = await postToScript({
      mode: "saveAkugyoLeaveCalendar",
      employeeNo: employee.no,
      name: employee.name,
      sheetName: employee.sheetName,
      year: akugyoLeaveCalendarYear,
      calendar: buildAkugyoLeaveCompactPayload(akugyoLeaveCalendarEntries),
      appVersion: APP_VERSION,
    });
    if (!result || !result.ok) throw new Error((result && result.message) || "休暇設定を保存できませんでした。");
    akugyoLeaveCalendarEntries = cloneAkugyoLeaveEntries(result.entries);
    akugyoLeaveCalendarSavedEntries = cloneAkugyoLeaveEntries(result.entries);
    akugyoLeaveCalendarDirty = false;
    renderAkugyoLeaveCalendar();
    handleResult(result, `${akugyoLeaveCalendarYear}年の休暇設定を保存しました。`);
  } catch (error) {
    handleError(error);
  } finally {
    stopSending(button);
    updateAkugyoLeaveCalendarButtonState();
    setAkugyoLeaveCalendarDirty(akugyoLeaveCalendarDirty);
  }
}

// ===== 悪行モードここまで ==================================================

function setupSheetOpenSelection() {
  if (selectAllSheetStaffButton) {
    selectAllSheetStaffButton.addEventListener("click", selectAllSheetStaff);
  }

  if (clearAllSheetStaffButton) {
    clearAllSheetStaffButton.addEventListener("click", clearAllSheetStaff);
  }

  if (sheetTargetMonth) {
    sheetTargetMonth.addEventListener("change", updateSheetOpenSelectionState);
  }

  if (sheetStaffSearch) {
    sheetStaffSearch.addEventListener("input", () => {
      setSheetStaffListExpanded(false);
      renderSheetStaffChecklist();
    });
  }

  if (sheetStaffListToggleButton) {
    sheetStaffListToggleButton.addEventListener("click", () => {
      setSheetStaffListExpanded(!isSheetStaffListExpanded);
    });
  }

  window.addEventListener("resize", updateSheetStaffListToggleVisibility);

  if (sheetBrowserMemo) {
    try {
      sheetBrowserMemo.value = localStorage.getItem(SHEET_BROWSER_MEMO_KEY) || "";
    } catch (error) {
      console.warn("ブラウザメモを読み込めませんでした。", error);
    }

    sheetBrowserMemo.addEventListener("input", () => {
      try {
        localStorage.setItem(SHEET_BROWSER_MEMO_KEY, sheetBrowserMemo.value);
      } catch (error) {
        console.warn("ブラウザメモを保存できませんでした。", error);
      }
    });
  }
}

function getFilteredSheetEmployees() {
  const query = String(sheetStaffSearch && sheetStaffSearch.value || "").trim();
  if (!query) return [...EMPLOYEES];

  // カンマ区切りで複数の名前・社員番号を同時検索できます。
  // 例：022,049 / 手塚,049 / 022、049
  const searchTerms = query
    .split(/[,，、\n]+/)
    .map((term) => String(term || "").trim())
    .filter(Boolean);

  if (!searchTerms.length) return [...EMPLOYEES];

  return EMPLOYEES.filter((emp) => {
    const normalizedName = normalizeName(emp.name).toLowerCase();
    const employeeNo = normalizeEmployeeNo(emp.no);

    return searchTerms.some((term) => {
      const normalizedNameTerm = normalizeName(term).toLowerCase();
      const numberTerm = term.replace(/\D/g, "");
      return normalizedName.includes(normalizedNameTerm) || Boolean(numberTerm && employeeNo.includes(numberTerm));
    });
  });
}

function setSheetStaffListExpanded(expanded) {
  isSheetStaffListExpanded = Boolean(expanded);

  if (sheetStaffChecklist) {
    sheetStaffChecklist.classList.toggle("is-expanded", isSheetStaffListExpanded);
    if (!isSheetStaffListExpanded) sheetStaffChecklist.scrollTop = 0;
  }

  updateSheetStaffListToggleVisibility();
}

function getSheetStaffChecklistColumnCount() {
  if (!sheetStaffChecklist) return 1;
  const columns = window.getComputedStyle(sheetStaffChecklist).gridTemplateColumns
    .split(/\s+/)
    .filter(Boolean);
  return Math.max(1, columns.length);
}

function updateSheetStaffListToggleVisibility() {
  if (!sheetStaffChecklist || !sheetStaffListToggleButton) return;

  const choiceCount = sheetStaffChecklist.querySelectorAll(".sheet-staff-choice").length;
  const visibleLimit = getSheetStaffChecklistColumnCount() * 4;
  const needsToggle = choiceCount > visibleLimit;

  if (!needsToggle && isSheetStaffListExpanded) {
    isSheetStaffListExpanded = false;
    sheetStaffChecklist.classList.remove("is-expanded");
    sheetStaffChecklist.scrollTop = 0;
  }

  sheetStaffListToggleButton.hidden = !needsToggle;
  sheetStaffListToggleButton.setAttribute("aria-expanded", String(isSheetStaffListExpanded));
  sheetStaffListToggleButton.textContent = isSheetStaffListExpanded
    ? "4行表示に戻す"
    : `全て表示（${choiceCount}名）`;
}

function renderSheetStaffChecklist() {
  if (!sheetStaffChecklist) return;

  const validEmployeeNos = new Set(EMPLOYEES.map((emp) => emp.no));
  selectedSheetEmployeeNos = new Set(
    Array.from(selectedSheetEmployeeNos).filter((employeeNo) => validEmployeeNos.has(employeeNo))
  );

  if (!hasInitializedSheetSelection && selectedEmployee) {
    selectedSheetEmployeeNos.add(selectedEmployee.no);
    hasInitializedSheetSelection = true;
  }

  sheetStaffChecklist.innerHTML = "";

  const filteredEmployees = getFilteredSheetEmployees();

  if (!filteredEmployees.length) {
    const empty = document.createElement("div");
    empty.className = "sheet-staff-empty";
    empty.textContent = EMPLOYEES.length ? "検索に該当するスタッフがいません" : "対象スタッフがいません";
    sheetStaffChecklist.appendChild(empty);
    updateSheetStaffListToggleVisibility();
    updateSheetOpenSelectionState();
    return;
  }

  filteredEmployees
    .sort((a, b) => Number(a.no || 0) - Number(b.no || 0))
    .forEach((emp) => {
      const label = document.createElement("label");
      label.className = "sheet-staff-choice";

      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.value = emp.no;
      checkbox.checked = selectedSheetEmployeeNos.has(emp.no);
      checkbox.setAttribute("aria-label", `${emp.name}の勤務表を対象にする`);

      const text = document.createElement("span");
      text.className = "sheet-staff-choice-text";
      text.textContent = `${emp.no} ${emp.name}`;
      text.title = `${emp.no} ${emp.name}`;

      label.classList.toggle("is-checked", checkbox.checked);

      checkbox.addEventListener("change", () => {
        if (checkbox.checked) {
          selectedSheetEmployeeNos.add(emp.no);
        } else {
          selectedSheetEmployeeNos.delete(emp.no);
        }
        label.classList.toggle("is-checked", checkbox.checked);
        updateSheetOpenSelectionState();
      });

      label.appendChild(checkbox);
      label.appendChild(text);
      sheetStaffChecklist.appendChild(label);
    });

  window.requestAnimationFrame(updateSheetStaffListToggleVisibility);
  updateSheetOpenSelectionState();
}

function selectAllSheetStaff() {
  getFilteredSheetEmployees().forEach((emp) => selectedSheetEmployeeNos.add(emp.no));
  hasInitializedSheetSelection = true;
  renderSheetStaffChecklist();
}

function clearAllSheetStaff() {
  getFilteredSheetEmployees().forEach((emp) => selectedSheetEmployeeNos.delete(emp.no));
  hasInitializedSheetSelection = true;
  renderSheetStaffChecklist();
}

function updateSheetOpenSelectionState() {
  const filteredEmployees = getFilteredSheetEmployees();
  const validSelectedCount = EMPLOYEES.filter((emp) => selectedSheetEmployeeNos.has(emp.no)).length;
  const filteredSelectedCount = filteredEmployees.filter((emp) => selectedSheetEmployeeNos.has(emp.no)).length;
  const isFiltering = Boolean(String(sheetStaffSearch && sheetStaffSearch.value || "").trim());

  if (sheetSelectionCount) {
    sheetSelectionCount.textContent = `選択 ${validSelectedCount}名`;
  }

  if (pdfButton) {
    pdfButton.disabled = Boolean(isSending || validSelectedCount === 0);
  }

  updatePunchStatusButtonState();

  if (selectAllSheetStaffButton) {
    selectAllSheetStaffButton.textContent = isFiltering ? "表示中を選択" : "全選択";
    selectAllSheetStaffButton.disabled = Boolean(
      isSending || !filteredEmployees.length || filteredSelectedCount === filteredEmployees.length
    );
  }

  if (clearAllSheetStaffButton) {
    clearAllSheetStaffButton.textContent = isFiltering ? "表示中を解除" : "全選択解除";
    clearAllSheetStaffButton.disabled = Boolean(isSending || filteredSelectedCount === 0);
  }

  if (sheetTargetMonth) {
    sheetTargetMonth.disabled = Boolean(isSending);
  }

  if (sheetStaffSearch) {
    sheetStaffSearch.disabled = Boolean(isSending);
  }

  if (sheetBrowserMemo) {
    sheetBrowserMemo.disabled = Boolean(isSending);
  }

  if (sheetStaffListToggleButton) {
    sheetStaffListToggleButton.disabled = Boolean(isSending);
  }

  if (sheetStaffChecklist) {
    sheetStaffChecklist.querySelectorAll('input[type="checkbox"]').forEach((checkbox) => {
      checkbox.disabled = Boolean(isSending);
    });
  }
}

function getSheetTargetDate() {
  const date = new Date();
  date.setDate(1);

  if (sheetTargetMonth && sheetTargetMonth.value === "previous") {
    date.setMonth(date.getMonth() - 1);
  }

  return formatDateInput(date);
}

function getSheetTargetMonthLabel() {
  return sheetTargetMonth && sheetTargetMonth.value === "previous" ? "先月分" : "当月分";
}

function setupPunchStatusButton() {
  if (document.getElementById("punchStatusButton")) return;

  const punchCard = actionButtons && actionButtons.closest(".card-block");
  if (!punchCard) return;

  const button = document.createElement("button");
  button.type = "button";
  button.id = "punchStatusButton";
  button.className = "sheet-button";
  button.textContent = "打刻状況を確認する";
  button.style.width = "100%";
  button.style.marginTop = "14px";
  button.addEventListener("click", openPunchStatusViewer);
  punchCard.appendChild(button);
  setupAkugyoLeaveCalendarButton();
  updatePunchStatusButtonState();
  updateAkugyoLeaveCalendarButtonState();
}

function updatePunchStatusButtonState() {
  const punchStatusButton = document.getElementById("punchStatusButton");
  if (!punchStatusButton) return;

  const defaultNo = getDefaultEmployeeNo();
  const defaultEmployee = EMPLOYEES.find((emp) => emp.no === defaultNo);
  punchStatusButton.disabled = Boolean(isSending || !defaultEmployee);
  punchStatusButton.title = defaultEmployee
    ? `デフォルト登録スタッフ：${defaultEmployee.no} ${defaultEmployee.name}`
    : "先にこの端末のデフォルトスタッフを登録してください";
  updateAkugyoLeaveCalendarButtonState();
}

function ensurePunchStatusViewer() {
  let overlay = document.getElementById("punchStatusViewer");
  if (overlay) return overlay;

  overlay = document.createElement("div");
  overlay.id = "punchStatusViewer";
  overlay.hidden = true;
  Object.assign(overlay.style, {
    position: "fixed",
    inset: "0",
    zIndex: "99999",
    background: "rgba(0,0,0,.5)",
    padding: "16px",
    overflow: "auto"
  });

  const panel = document.createElement("div");
  Object.assign(panel.style, {
    maxWidth: "980px",
    margin: "0 auto",
    background: "#fff",
    borderRadius: "14px",
    boxShadow: "0 20px 60px rgba(0,0,0,.25)",
    overflow: "hidden"
  });

  const header = document.createElement("div");
  Object.assign(header.style, {
    position: "sticky",
    top: "0",
    zIndex: "2",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "12px",
    padding: "14px 16px",
    background: "#fff",
    borderBottom: "1px solid #ddd"
  });

  const title = document.createElement("strong");
  title.id = "punchStatusViewerTitle";
  title.textContent = "打刻状況";
  title.style.fontSize = "18px";

  const close = document.createElement("button");
  close.type = "button";
  close.textContent = "閉じる";
  Object.assign(close.style, {
    minHeight: "40px",
    padding: "0 14px",
    borderRadius: "8px",
    border: "1px solid #aaa",
    background: "#fff",
    fontWeight: "700",
    cursor: "pointer"
  });
  close.addEventListener("click", closePunchStatusViewer);

  header.appendChild(title);
  header.appendChild(close);

  const controls = document.createElement("div");
  controls.id = "punchStatusViewerControls";
  Object.assign(controls.style, {
    padding: "12px 16px 0",
    background: "#fff"
  });

  const content = document.createElement("div");
  content.id = "punchStatusViewerContent";
  content.style.padding = "16px";

  panel.appendChild(header);
  panel.appendChild(controls);
  panel.appendChild(content);
  overlay.appendChild(panel);
  document.body.appendChild(overlay);

  overlay.addEventListener("click", (event) => {
    if (event.target === overlay) closePunchStatusViewer();
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !overlay.hidden) closePunchStatusViewer();
  });

  return overlay;
}

function closePunchStatusViewer() {
  closePunchStatusMetricDetail();
  const overlay = document.getElementById("punchStatusViewer");
  if (overlay) overlay.hidden = true;
  document.body.style.overflow = "";
}

function combinePunchStatusTime(hourValue, minuteValue) {
  const hour = String(hourValue ?? "").trim();
  const minute = String(minuteValue ?? "").trim();
  if (!hour) return "";
  if (hour === "有給" || hour === "出張") return hour;
  if (!minute) return hour;
  return `${hour}:${minute.padStart(2, "0")}`;
}

function parsePunchStatusNumber(value) {
  const text = String(value ?? "").trim().replace(/,/g, "");
  if (!text) return null;
  const number = Number(text);
  return Number.isFinite(number) ? number : null;
}

function formatPunchStatusNumber(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return "0";
  return String(Math.round(number * 100) / 100);
}

function getPunchStatusElapsedDayLimit(status) {
  const match = String(status && status.targetKey || "").match(/^(\d{4})-(\d{2})$/);
  if (!match) return Array.isArray(status && status.rows) ? status.rows.length : 0;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const daysInMonth = new Date(year, month, 0).getDate();
  const today = new Date();

  if (today.getFullYear() === year && today.getMonth() + 1 === month) {
    return Math.min(today.getDate(), daysInMonth);
  }

  return daysInMonth;
}

function getPunchStatusNonAttendanceDays(status) {
  const rows = Array.isArray(status && status.rows) ? status.rows : [];
  const dayLimit = getPunchStatusElapsedDayLimit(status);
  let count = 0;

  rows.forEach((row, index) => {
    if (index >= dayLimit || !String(row && row.date || "").trim()) return;
    const startHour = String((row && row.startHour) ?? "").trim();
    const countsAsAttendance =
      parsePunchStatusNumber(startHour) !== null ||
      startHour === "有給" ||
      startHour === "出張";
    if (!countsAsAttendance) count++;
  });

  return count;
}

function getPunchStatusTotals(status) {
  const rows = Array.isArray(status && status.rows) ? status.rows : [];
  let totalWorkHours = 0;
  let totalOvertime = 0;

  rows.forEach((row) => {
    const workHours = parsePunchStatusNumber(row && row.workHours);
    const overtime = parsePunchStatusNumber(row && row.overtime);
    if (workHours !== null) totalWorkHours += workHours;
    if (overtime !== null) totalOvertime += overtime;
  });

  return {
    totalWorkHours: formatPunchStatusNumber(totalWorkHours),
    totalOvertime: formatPunchStatusNumber(totalOvertime),
  };
}

function renderPunchStatusEmployee(status, content) {
  if (isAkugyoMode) {
    renderAkugyoPunchStatusEmployee(status, content);
    return;
  }

  content.innerHTML = "";

  const heading = document.createElement("div");
  heading.style.marginBottom = "12px";

  const name = document.createElement("div");
  name.textContent = `${status.employeeNo} ${status.name}`;
  name.style.fontSize = "20px";
  name.style.fontWeight = "800";

  const month = document.createElement("div");
  month.textContent = status.periodLabel || status.targetKey || "";
  month.style.marginTop = "3px";
  month.style.color = "#555";

  heading.appendChild(name);
  heading.appendChild(month);
  content.appendChild(heading);

  if (!status.exists) {
    const empty = document.createElement("div");
    empty.textContent = "この月の勤務表はまだありません。";
    Object.assign(empty.style, {
      padding: "18px",
      borderRadius: "10px",
      background: "#f5f5f5",
      fontWeight: "700"
    });
    content.appendChild(empty);
    return;
  }

  const summary = document.createElement("div");
  Object.assign(summary.style, {
    display: "grid",
    gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
    gap: "8px",
    marginBottom: "14px"
  });

  [
    ["worked", "出勤日数", status.workedDays],
    ["absent", "非出勤日数", getPunchStatusNonAttendanceDays(status)],
    ["break", "休憩変更回数", getPunchStatusMetricRows(status, "break").length],
    ["time", "勤務時間変更回数", getPunchStatusMetricRows(status, "time").length]
  ].forEach(([metric, label, value]) => {
    summary.appendChild(createPunchStatusMetricButton(status, metric, label, value, true, false));
  });
  content.appendChild(summary);

  const scroller = document.createElement("div");
  scroller.style.overflowX = "auto";
  scroller.style.WebkitOverflowScrolling = "touch";

  const table = document.createElement("table");
  Object.assign(table.style, {
    width: "100%",
    minWidth: "760px",
    borderCollapse: "collapse",
    fontSize: "14px"
  });

  const headers = ["日付", "曜", "出勤", "退勤", "実働", "残業", "週40超", "不就労"];
  const thead = document.createElement("thead");
  const headerRow = document.createElement("tr");
  headers.forEach((label) => {
    const th = document.createElement("th");
    th.textContent = label;
    Object.assign(th.style, {
      position: "sticky",
      top: "0",
      padding: "9px 8px",
      border: "1px solid #d9d9d9",
      background: "#f7f7f7",
      whiteSpace: "nowrap",
      textAlign: "center"
    });
    headerRow.appendChild(th);
  });
  thead.appendChild(headerRow);
  table.appendChild(thead);

  const tbody = document.createElement("tbody");
  (Array.isArray(status.rows) ? status.rows : []).forEach((row) => {
    if (!String(row.date || "").trim()) return;
    const tr = document.createElement("tr");
    const values = [
      row.date,
      row.weekday,
      combinePunchStatusTime(row.startHour, row.startMinute),
      combinePunchStatusTime(row.endHour, row.endMinute),
      row.workHours,
      row.overtime,
      row.week40Over,
      row.nonWork
    ];
    values.forEach((value, index) => {
      const td = document.createElement("td");
      td.textContent = String(value ?? "");
      Object.assign(td.style, {
        padding: "8px",
        border: "1px solid #e1e1e1",
        whiteSpace: "nowrap",
        textAlign: index < 2 ? "center" : "right"
      });
      tr.appendChild(td);
    });
    tbody.appendChild(tr);
  });
  table.appendChild(tbody);
  scroller.appendChild(table);
  content.appendChild(scroller);

  const totals = getPunchStatusTotals(status);
  const bottomSummary = document.createElement("div");
  Object.assign(bottomSummary.style, {
    display: "grid",
    gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
    gap: "8px",
    marginTop: "14px"
  });

  [
    ["hours", "総労働時間", totals.totalWorkHours],
    ["overtime", "残業", totals.totalOvertime],
    ["paid", "有給", String(status.paidLeaveDays ?? "").trim() || "0"]
  ].forEach(([metric, label, value]) => {
    bottomSummary.appendChild(createPunchStatusMetricButton(status, metric, label, value, false, false));
  });
  content.appendChild(bottomSummary);

  const note = document.createElement("div");
  note.textContent = "表示専用です。この画面から勤務データは変更できません。";
  Object.assign(note.style, {
    marginTop: "12px",
    color: "#666",
    fontSize: "12px"
  });
  content.appendChild(note);
}

function showPunchStatusViewer(result, monthLabel) {
  closePunchStatusMetricDetail();
  currentPunchStatusResult = result || null;
  currentPunchStatusMonthLabel = monthLabel || "";
  const statuses = Array.isArray(result && result.statuses) ? result.statuses : [];
  if (!statuses.length) throw new Error("表示できる打刻状況がありません。");

  const overlay = ensurePunchStatusViewer();
  const title = document.getElementById("punchStatusViewerTitle");
  const controls = document.getElementById("punchStatusViewerControls");
  const content = document.getElementById("punchStatusViewerContent");
  if (!controls || !content) return;

  if (title) title.textContent = `${monthLabel}の打刻状況`;
  controls.innerHTML = "";

  if (statuses.length > 1) {
    const label = document.createElement("label");
    label.textContent = "表示スタッフ：";
    label.style.fontWeight = "700";

    const select = document.createElement("select");
    Object.assign(select.style, {
      marginLeft: "8px",
      minHeight: "42px",
      maxWidth: "100%",
      padding: "0 10px",
      borderRadius: "8px",
      border: "1px solid #aaa",
      background: "#fff"
    });
    statuses.forEach((status, index) => {
      const option = document.createElement("option");
      option.value = String(index);
      option.textContent = `${status.employeeNo} ${status.name}${status.exists ? "" : "（シートなし）"}`;
      select.appendChild(option);
    });
    select.addEventListener("change", () => {
      renderPunchStatusEmployee(statuses[Number(select.value)] || statuses[0], content);
    });
    label.appendChild(select);
    controls.appendChild(label);
  }

  renderPunchStatusEmployee(statuses[0], content);
  overlay.hidden = false;
  document.body.style.overflow = "hidden";
}

async function openPunchStatusViewer() {
  if (isSending) {
    showMessage("今処理中だから、少し待ってね。", "loading");
    return;
  }

  const defaultNo = getDefaultEmployeeNo();
  const defaultEmployee = EMPLOYEES.find((emp) => emp.no === defaultNo);

  if (!defaultEmployee) {
    showMessage("この端末にデフォルトスタッフが登録されていません。先にスタッフを選んでデフォルト登録してください。", "error");
    updatePunchStatusButtonState();
    return;
  }

  const targetDate = getSheetTargetDate();
  const monthLabel = getSheetTargetMonthLabel();
  const punchStatusButton = document.getElementById("punchStatusButton");

  startSending(punchStatusButton, `${monthLabel}の打刻状況を読み込み中...`);

  try {
    const result = await postToScript({
      mode: "getPunchStatus",
      employeeNos: [defaultEmployee.no],
      date: targetDate,
      appVersion: APP_VERSION,
    });

    handleResult(result, `${monthLabel}の打刻状況を読み込みました。`);
    showPunchStatusViewer(result, monthLabel);
  } catch (error) {
    handleError(error);
  } finally {
    stopSending(punchStatusButton);
  }
}

async function openStaffSheet() {
  if (isSending) {
    showMessage("今処理中だから、少し待ってね。", "loading");
    return;
  }

  const selectedEmployees = EMPLOYEES.filter((emp) => selectedSheetEmployeeNos.has(emp.no));

  if (!selectedEmployees.length) {
    showMessage("スプレッドシートを開くスタッフにチェックを入れてね。", "error");
    updateSheetOpenSelectionState();
    return;
  }

  const targetDate = getSheetTargetDate();
  const monthLabel = getSheetTargetMonthLabel();

  startSending(pdfButton, `${monthLabel}の勤務表を準備中...`);

  try {
    const result = await postToScript({
      mode: "openSelectedSheets",
      employeeNos: selectedEmployees.map((emp) => emp.no),
      date: targetDate,
      appVersion: APP_VERSION,
    });

    const missingCount = Array.isArray(result.missingStaffNames) ? result.missingStaffNames.length : 0;
    const successText = missingCount
      ? `${monthLabel}：${result.shownCount}名分を表示します（シートなし ${missingCount}名）`
      : `${monthLabel}：${result.shownCount}名分のシートだけ表示して開きます。`;

    handleResult(result, successText);

    if (result.sheetUrl) {
      window.location.href = result.sheetUrl;
    }
  } catch (error) {
    handleError(error);
  } finally {
    stopSending(pdfButton);
  }
}

function setupAdminSheetOpen() {
  if (!showAllSheetsButton) return;

  showAllSheetsButton.addEventListener("click", showAllSheetsForAdmin);

  if (adminOpenKeyInput) {
    adminOpenKeyInput.addEventListener("input", updateShowAllSheetsButtonState);
    updateShowAllSheetsButtonState();
  }
}

function updateShowAllSheetsButtonState() {
  if (!showAllSheetsButton || !adminOpenKeyInput) return;

  showAllSheetsButton.disabled = adminOpenKeyInput.value.trim() !== "open" || isSending;
}

async function showAllSheetsForAdmin() {
  if (isSending) {
    showMessage("今処理中だから、少し待ってね。", "loading");
    return;
  }

  const adminKey = adminOpenKeyInput ? adminOpenKeyInput.value.trim() : "";

  if (adminKey !== "open") {
    showMessage("全シート表示をするには、合言葉 open を入力してね。", "error");
    updateShowAllSheetsButtonState();
    return;
  }

  const ok = window.confirm("全シートを表示します。管理者作業用に戻してよろしいですか？");

  if (!ok) return;

  startSending(showAllSheetsButton, "全シート表示中...");

  try {
    const result = await postToScript({
      mode: "showAllSheets",
      adminKey,
      appVersion: APP_VERSION,
    });

    handleResult(result, "全シートを表示しました。");

    if (adminOpenKeyInput) {
      adminOpenKeyInput.value = "";
      updateShowAllSheetsButtonState();
    }
  } catch (error) {
    handleError(error);
  } finally {
    stopSending(showAllSheetsButton);
  }
}



function setupScrollToTopButton() {
  if (scrollToTopButton) {
    scrollToTopButton.addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }

  if (scrollToBottomButton) {
    scrollToBottomButton.addEventListener("click", () => {
      const bottom = Math.max(
        document.body.scrollHeight,
        document.documentElement.scrollHeight
      );
      window.scrollTo({ top: bottom, behavior: "smooth" });
    });
  }
}

function setupWeeklySchedule() {
  setupCustomTimePicker();
  setupWeeklyScheduleGrid(newStaffWeeklyScheduleGrid);
  setupWeeklyScheduleGrid(registrationWeeklyScheduleGrid);
  setupClockTimeInput(newStartTime);
  setupClockTimeInput(newEndTime);
  setupClockTimeInput(editRegistrationStartTime);
  setupClockTimeInput(editRegistrationEndTime);
  setupClockTimeInput(editRegistrationBulkTimeInput);
  setupClockTimeInput(editTime);

  [newStartTime, newEndTime, newBreakMinutes].forEach((input) => {
    if (!input) return;
    input.addEventListener("input", () => updateDerivedSchedulePreviewForGrid(newStaffWeeklyScheduleGrid));
    input.addEventListener("change", () => updateDerivedSchedulePreviewForGrid(newStaffWeeklyScheduleGrid));
  });
  [editRegistrationStartTime, editRegistrationEndTime, editRegistrationBreakMinutes].forEach((input) => {
    if (!input) return;
    input.addEventListener("input", () => updateDerivedSchedulePreviewForGrid(registrationWeeklyScheduleGrid));
    input.addEventListener("change", () => updateDerivedSchedulePreviewForGrid(registrationWeeklyScheduleGrid));
  });

  renderScheduleGrid(newStaffWeeklyScheduleGrid, getDefaultWeeklySchedule());
  renderScheduleGrid(registrationWeeklyScheduleGrid, getDefaultWeeklySchedule());

  if (applyNewStaffStartTimeButton) {
    applyNewStaffStartTimeButton.addEventListener("click", applyNewStaffStartTimeToMondayThroughSaturday);
  }
}

function setupWeeklyScheduleGrid(grid) {
  if (!grid) return;
  grid.querySelectorAll(".weekly-schedule-row").forEach((row) => {
    const off = row.querySelector(".schedule-off");
    const time = row.querySelector(".schedule-time");
    if (!off || !time) return;
    setupClockTimeInput(time);
    time.addEventListener("input", () => updateDerivedSchedulePreviewForGrid(grid));
    time.addEventListener("change", () => updateDerivedSchedulePreviewForGrid(grid));
    off.addEventListener("change", () => {
      time.disabled = off.checked || isSending;
      row.classList.toggle("is-off", off.checked);
      updateDerivedSchedulePreviewForGrid(grid);
    });
  });
}

function setupClockTimeInput(input) {
  if (!input || input.dataset.clockPickerReady === "true") return;
  input.dataset.clockPickerReady = "true";
  input.readOnly = true;
  input.addEventListener("click", () => openCustomTimePicker(input));
  input.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    openCustomTimePicker(input);
  });
}

function setupCustomTimePicker() {
  if (!timePickerModal || timePickerModal.dataset.ready === "true") return;
  timePickerModal.dataset.ready = "true";

  if (timePickerCloseButton) timePickerCloseButton.addEventListener("click", closeCustomTimePicker);
  if (timePickerCancelButton) timePickerCancelButton.addEventListener("click", closeCustomTimePicker);
  if (timePickerConfirmButton) timePickerConfirmButton.addEventListener("click", confirmCustomTimePicker);
  if (timePickerHourButton) timePickerHourButton.addEventListener("click", () => setTimePickerPhase("hour"));
  if (timePickerMinuteButton) timePickerMinuteButton.addEventListener("click", () => setTimePickerPhase("minute"));

  timePickerModal.querySelectorAll("[data-time-picker-close='true']").forEach((element) => {
    element.addEventListener("click", closeCustomTimePicker);
  });

  if (timePickerClockFace) {
    timePickerClockFace.addEventListener("pointerdown", handleTimePickerClockPointer);
  }

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && timePickerModal && !timePickerModal.hidden) {
      closeCustomTimePicker();
    }
  });
}

function openCustomTimePicker(target) {
  if (!target || target.disabled || !timePickerModal) return;
  const parsed = parseClockTime(target.value || "08:00");
  timePickerTarget = target;
  if (timePickerTitle) {
    timePickerTitle.textContent = String(target.dataset.clockTitle || "時間を選択").trim() || "時間を選択";
  }
  timePickerHour = parsed.hour;
  timePickerMinute = parsed.minute;
  timePickerPhase = "hour";
  renderCustomTimePicker();
  timePickerModal.hidden = false;
  document.body.classList.add("time-picker-open");
  window.setTimeout(() => {
    if (timePickerHourButton) timePickerHourButton.focus();
  }, 0);
}

function closeCustomTimePicker() {
  if (!timePickerModal) return;
  timePickerModal.hidden = true;
  document.body.classList.remove("time-picker-open");
  const previousTarget = timePickerTarget;
  timePickerTarget = null;
  if (previousTarget && typeof previousTarget.focus === "function") previousTarget.focus();
}

function confirmCustomTimePicker() {
  if (!timePickerTarget) {
    closeCustomTimePicker();
    return;
  }
  const nextValue = `${String(timePickerHour).padStart(2, "0")}:${String(timePickerMinute).padStart(2, "0")}`;
  timePickerTarget.value = nextValue;
  timePickerTarget.dispatchEvent(new Event("input", { bubbles: true }));
  timePickerTarget.dispatchEvent(new Event("change", { bubbles: true }));
  closeCustomTimePicker();
}

function parseClockTime(value) {
  const match = String(value || "").trim().match(/^(\d{1,2}):(\d{2})$/);
  let hour = match ? Number(match[1]) : 8;
  let minute = match ? Number(match[2]) : 0;
  if (!Number.isInteger(hour) || hour < 0 || hour > 23) hour = 8;
  if (!Number.isInteger(minute) || minute < 0 || minute > 59) minute = 0;
  minute = Math.round(minute / 15) * 15;
  if (minute === 60) {
    minute = 0;
    hour = (hour + 1) % 24;
  }
  return { hour, minute };
}

function setTimePickerPhase(phase) {
  timePickerPhase = phase === "minute" ? "minute" : "hour";
  renderCustomTimePicker();
}

function renderCustomTimePicker() {
  if (timePickerHourButton) {
    timePickerHourButton.textContent = String(timePickerHour).padStart(2, "0");
    timePickerHourButton.classList.toggle("is-active", timePickerPhase === "hour");
  }
  if (timePickerMinuteButton) {
    timePickerMinuteButton.textContent = String(timePickerMinute).padStart(2, "0");
    timePickerMinuteButton.classList.toggle("is-active", timePickerPhase === "minute");
  }
  if (timePickerInstruction) {
    timePickerInstruction.textContent = timePickerPhase === "hour"
      ? "時を選択してください（内側は13〜00時）"
      : "分を選択してください";
  }
  renderTimePickerClockNumbers();
  updateTimePickerHand();
}

function renderTimePickerClockNumbers() {
  if (!timePickerNumberLayer) return;
  timePickerNumberLayer.innerHTML = "";

  if (timePickerPhase === "hour") {
    for (let hour = 1; hour <= 12; hour++) {
      addTimePickerNumber(hour, String(hour), 42, hour === timePickerHour);
    }
    for (let hour = 13; hour <= 23; hour++) {
      addTimePickerNumber(hour, String(hour), 27, hour === timePickerHour);
    }
    addTimePickerNumber(0, "00", 27, timePickerHour === 0);
    return;
  }

  [0, 15, 30, 45].forEach((minute) => {
    addTimePickerNumber(minute, String(minute).padStart(2, "0"), 42, minute === timePickerMinute);
  });

  for (let index = 0; index < 12; index++) {
    const minute = index * 5;
    if ([0, 15, 30, 45].includes(minute)) continue;
    const tick = document.createElement("span");
    tick.className = "time-picker-minute-tick";
    positionTimePickerElement(tick, minute * 6, 42);
    timePickerNumberLayer.appendChild(tick);
  }
}

function addTimePickerNumber(value, label, radiusPercent, selected) {
  if (!timePickerNumberLayer) return;
  const button = document.createElement("button");
  button.type = "button";
  button.className = `time-picker-number${selected ? " is-selected" : ""}`;
  button.textContent = label;
  button.setAttribute("aria-label", timePickerPhase === "hour" ? `${label}時` : `${label}分`);
  const angle = timePickerPhase === "hour" ? (value % 12) * 30 : value * 6;
  positionTimePickerElement(button, angle, radiusPercent);
  button.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    event.stopPropagation();
    selectTimePickerValue(value);
  });
  timePickerNumberLayer.appendChild(button);
}

function positionTimePickerElement(element, angleDegrees, radiusPercent) {
  const radians = angleDegrees * Math.PI / 180;
  const x = 50 + radiusPercent * Math.sin(radians);
  const y = 50 - radiusPercent * Math.cos(radians);
  element.style.left = `${x}%`;
  element.style.top = `${y}%`;
}

function selectTimePickerValue(value) {
  if (timePickerPhase === "hour") {
    timePickerHour = Number(value);
    renderCustomTimePicker();
    window.setTimeout(() => setTimePickerPhase("minute"), 120);
    return;
  }
  timePickerMinute = Number(value);
  renderCustomTimePicker();
}

function handleTimePickerClockPointer(event) {
  if (!timePickerClockFace) return;
  const rect = timePickerClockFace.getBoundingClientRect();
  const centerX = rect.left + rect.width / 2;
  const centerY = rect.top + rect.height / 2;
  const dx = event.clientX - centerX;
  const dy = event.clientY - centerY;
  const distance = Math.hypot(dx, dy);
  if (distance < 24) return;

  let angle = Math.atan2(dx, -dy);
  if (angle < 0) angle += Math.PI * 2;

  if (timePickerPhase === "hour") {
    const hourOnDial = Math.round(angle / (Math.PI * 2) * 12) % 12;
    const useInnerDial = distance < rect.width * 0.35;
    timePickerHour = useInnerDial
      ? (hourOnDial === 0 ? 0 : hourOnDial + 12)
      : (hourOnDial === 0 ? 12 : hourOnDial);
    renderCustomTimePicker();
    window.setTimeout(() => setTimePickerPhase("minute"), 120);
    return;
  }

  timePickerMinute = (Math.round(angle / (Math.PI / 2)) * 15) % 60;
  renderCustomTimePicker();
}

function updateTimePickerHand() {
  if (!timePickerHand) return;
  let angle = 0;
  let lengthPercent = 42;

  if (timePickerPhase === "hour") {
    angle = (timePickerHour % 12) * 30;
    lengthPercent = timePickerHour === 0 || timePickerHour >= 13 ? 27 : 42;
  } else {
    angle = timePickerMinute * 6;
    lengthPercent = 42;
  }

  timePickerHand.style.setProperty("--time-picker-angle", `${angle}deg`);
  timePickerHand.style.setProperty("--time-picker-hand-length", `${lengthPercent}%`);
}

function getDerivedSchedulePatternInputs(grid) {
  if (grid === newStaffWeeklyScheduleGrid) {
    return { startInput: newStartTime, endInput: newEndTime, breakInput: newBreakMinutes };
  }
  if (grid === registrationWeeklyScheduleGrid) {
    return { startInput: editRegistrationStartTime, endInput: editRegistrationEndTime, breakInput: editRegistrationBreakMinutes };
  }
  return null;
}

function getBaseWorkPatternForGrid(grid) {
  const inputs = getDerivedSchedulePatternInputs(grid);
  if (!inputs || !inputs.startInput || !inputs.endInput || !inputs.breakInput) return null;
  const start = parseClockTime(inputs.startInput.value || "08:00");
  const end = parseClockTime(inputs.endInput.value || "17:00");
  const startMinutes = start.hour * 60 + start.minute;
  const endMinutes = end.hour * 60 + end.minute;
  const spanMinutes = endMinutes - startMinutes;
  const breakMinutes = Number(String(inputs.breakInput.value || "0").trim());
  if (!Number.isFinite(breakMinutes) || breakMinutes < 0 || spanMinutes <= breakMinutes) {
    return { valid: false, spanMinutes, breakMinutes };
  }
  return {
    valid: true,
    spanMinutes,
    breakMinutes,
    workMinutes: spanMinutes - breakMinutes,
  };
}

function minutesToClockText(totalMinutes) {
  const normalized = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  return `${String(Math.floor(normalized / 60)).padStart(2, "0")}:${String(normalized % 60).padStart(2, "0")}`;
}

function formatWorkMinutesForPreview(minutes) {
  const value = Math.max(0, Number(minutes || 0));
  const hours = Math.floor(value / 60);
  const remainder = value % 60;
  if (!remainder) return `${hours}時間`;
  if (!hours) return `${remainder}分`;
  return `${hours}時間${remainder}分`;
}

function updateDerivedSchedulePreviewForGrid(grid) {
  if (!grid) return;
  const pattern = getBaseWorkPatternForGrid(grid);
  grid.querySelectorAll(".weekly-schedule-row").forEach((row) => {
    const off = row.querySelector(".schedule-off");
    const time = row.querySelector(".schedule-time");
    const timeLabel = time && time.closest("label");
    if (!time || !timeLabel) return;

    let preview = timeLabel.querySelector(".schedule-derived-preview");
    if (!preview) {
      preview = document.createElement("span");
      preview.className = "schedule-derived-preview";
      timeLabel.appendChild(preview);
    }

    if (off && off.checked) {
      preview.textContent = "休み";
      preview.classList.add("is-off");
      preview.classList.remove("is-error");
      return;
    }

    preview.classList.remove("is-off");
    if (!pattern || !pattern.valid) {
      preview.textContent = "基本の出退勤・休憩時間を確認";
      preview.classList.add("is-error");
      return;
    }

    const start = parseClockTime(time.value || "08:00");
    const startMinutes = start.hour * 60 + start.minute;
    const endText = minutesToClockText(startMinutes + pattern.spanMinutes);
    preview.textContent = `退勤 ${endText} ／ 実働 ${formatWorkMinutesForPreview(pattern.workMinutes)}`;
    preview.classList.remove("is-error");
  });
}

function applyTimeToMondayThroughSaturday(grid, rawTime) {
  if (!grid) return "";
  const parsed = parseClockTime(rawTime || "08:00");
  const timeValue = `${String(parsed.hour).padStart(2, "0")}:${String(parsed.minute).padStart(2, "0")}`;
  const targetDays = new Set(["mon", "tue", "wed", "thu", "fri", "sat"]);

  grid.querySelectorAll(".weekly-schedule-row").forEach((row) => {
    if (!targetDays.has(row.dataset.day)) return;
    const off = row.querySelector(".schedule-off");
    const time = row.querySelector(".schedule-time");
    if (off) off.checked = false;
    if (time) {
      time.value = timeValue;
      time.disabled = isSending;
    }
    row.classList.remove("is-off");
  });

  updateDerivedSchedulePreviewForGrid(grid);
  return timeValue;
}

function applyBulkScheduleTimeToMondayThroughSaturday() {
  if (!weeklyScheduleGrid || !bulkScheduleTimeInput) return;
  const timeValue = applyTimeToMondayThroughSaturday(weeklyScheduleGrid, bulkScheduleTimeInput.value);
  showMessage(`月曜日〜土曜日へ ${timeValue} を一括反映しました。最後に「勤務予定を更新」を押してください。`, "ok");
}

function applyNewStaffStartTimeToMondayThroughSaturday() {
  if (!newStaffWeeklyScheduleGrid || !newStartTime) return;
  const timeValue = applyTimeToMondayThroughSaturday(newStaffWeeklyScheduleGrid, newStartTime.value);
  showMessage(`新規スタッフの月曜日〜土曜日へ ${timeValue} を一括反映しました。`, "ok");
}

function getDefaultWeeklySchedule() {
  return {
    mon: { isOff: false, startTime: "08:00" }, tue: { isOff: false, startTime: "08:00" },
    wed: { isOff: false, startTime: "08:00" }, thu: { isOff: false, startTime: "08:00" },
    fri: { isOff: false, startTime: "08:00" }, sat: { isOff: true, startTime: "" },
    sun: { isOff: true, startTime: "" },
  };
}

function renderWeeklySchedule(schedule) { renderScheduleGrid(weeklyScheduleGrid, schedule); }

function renderScheduleGrid(grid, schedule) {
  if (!grid) return;
  const merged = { ...getDefaultWeeklySchedule(), ...(schedule || {}) };
  grid.querySelectorAll(".weekly-schedule-row").forEach((row) => {
    const item = merged[row.dataset.day] || {};
    const off = row.querySelector(".schedule-off");
    const time = row.querySelector(".schedule-time");
    if (!off || !time) return;
    off.checked = Boolean(item.isOff);
    time.value = item.startTime || "08:00";
    time.disabled = off.checked || isSending;
    row.classList.toggle("is-off", off.checked);
  });
  updateDerivedSchedulePreviewForGrid(grid);
}

function resetWeeklyScheduleView(emp) {
  if (scheduleTargetEmployee) scheduleTargetEmployee.textContent = emp ? `${emp.no} ${emp.name}` : "未選択";
  if (weeklyScheduleDisplay) {
    weeklyScheduleDisplay.hidden = false;
    weeklyScheduleDisplay.textContent = emp ? "勤務予定を読み込み中..." : "スタッフを選択してください";
  }
  if (weeklyScheduleStatus) weeklyScheduleStatus.textContent = emp ? "登録済み予定を自動で読み込んでいます。" : "スタッフを選択してください。";
  renderWeeklySchedule(getDefaultWeeklySchedule());
  if (emp) loadSelectedWeeklySchedule(emp);
}

async function fetchWeeklySchedule(emp) {
  const result = await postToScript({ mode: "getWeeklySchedule", employeeNo: emp.no, name: emp.name, appVersion: APP_VERSION });
  if (!result || !result.ok) throw new Error((result && result.message) || "勤務予定を取得できませんでした。");
  return result.schedule || {};
}

async function loadSelectedWeeklySchedule(emp) {
  if (!emp) return;
  const checkedNo = emp.no;

  try {
    const schedule = await fetchWeeklySchedule(emp);
    if (!selectedEmployee || selectedEmployee.no !== checkedNo) return;

    const displaySchedule = Object.keys(schedule).length ? schedule : getDefaultWeeklySchedule();
    renderWeeklyScheduleDisplay(displaySchedule);
    renderWeeklySchedule(displaySchedule);

    if (weeklyScheduleStatus) {
      weeklyScheduleStatus.textContent = Object.keys(schedule).length
        ? "登録済み勤務予定を読み込みました。"
        : "勤務予定はまだ未登録です。初期値を変更して保存できます。";
    }
  } catch (error) {
    if (!selectedEmployee || selectedEmployee.no !== checkedNo) return;
    if (weeklyScheduleDisplay) weeklyScheduleDisplay.textContent = "勤務予定を取得できませんでした";
    if (weeklyScheduleStatus) weeklyScheduleStatus.textContent = `表示に失敗しました：${error.message}`;
    console.error(error);
  }
}

function renderWeeklyScheduleDisplay(schedule) {
  if (!weeklyScheduleDisplay) return;

  const labels = { mon:"月", tue:"火", wed:"水", thu:"木", fri:"金", sat:"土", sun:"日" };
  const merged = { ...getDefaultWeeklySchedule(), ...(schedule || {}) };
  weeklyScheduleDisplay.innerHTML = "";

  Object.keys(labels).forEach((day) => {
    const item = merged[day] || {};
    const chip = document.createElement("span");
    chip.className = `weekly-schedule-chip${item.isOff ? " is-off" : ""}`;

    const dayEl = document.createElement("strong");
    dayEl.textContent = labels[day];

    const valueEl = document.createElement("span");
    valueEl.textContent = item.isOff ? "休み" : `${normalizeScheduleTimeForDisplay(item.startTime) || "未設定"}～`;

    chip.appendChild(dayEl);
    chip.appendChild(valueEl);
    weeklyScheduleDisplay.appendChild(chip);
  });

  weeklyScheduleDisplay.hidden = false;
}

function normalizeScheduleTimeForDisplay(value) {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return `${String(value.getHours()).padStart(2, "0")}:${String(value.getMinutes()).padStart(2, "0")}`;
  }

  const text = String(value === null || value === undefined ? "" : value).trim();
  if (!text) return "";

  const direct = text.match(/^(\d{1,2}):(\d{2})$/);
  if (direct) return `${String(Number(direct[1])).padStart(2, "0")}:${direct[2]}`;

  const dateText = text.match(/(?:^|\s)(\d{1,2}):(\d{2}):(\d{2})(?:\s|$)/);
  if (dateText) return `${String(Number(dateText[1])).padStart(2, "0")}:${dateText[2]}`;

  return text;
}

function collectWeeklySchedule(grid = weeklyScheduleGrid) {
  const schedule = {};
  if (!grid) return schedule;
  grid.querySelectorAll(".weekly-schedule-row").forEach((row) => {
    const off = row.querySelector(".schedule-off"); const time = row.querySelector(".schedule-time");
    schedule[row.dataset.day] = { isOff: Boolean(off && off.checked), startTime: off && off.checked ? "" : String(time && time.value || "08:00") };
  });
  return schedule;
}

async function saveWeeklySchedule() {
  if (isRestrictedSelection()) {
    showMessage("デフォルト登録スタッフ以外の勤務時間は変更できません。", "error");
    return;
  }
  if (isSending) return;
  if (!selectedEmployee) { showMessage("先にスタッフを選んでね。", "error"); return; }
  const schedule = collectWeeklySchedule();
  const invalidDay = Object.keys(schedule).find((day) => !schedule[day].isOff && !schedule[day].startTime);
  if (invalidDay) { showMessage("出勤日にする曜日は出勤時間を入力してね。", "error"); return; }
  startSending(saveWeeklyScheduleButton, "勤務予定を更新中...");
  try {
    const result = await postToScript({ mode: "saveWeeklySchedule", employeeNo: selectedEmployee.no, name: selectedEmployee.name, schedule, appVersion: APP_VERSION });
    handleResult(result, `${selectedEmployee.name}の勤務予定を更新しました。`);
    renderWeeklySchedule(result.schedule || schedule); renderWeeklyScheduleDisplay(result.schedule || schedule);
    if (weeklyScheduleStatus) weeklyScheduleStatus.textContent = "更新後の勤務予定を表示しています。";
  } catch (error) {
    handleError(error);
    if (isParkingConflictMessage(error && error.message)) window.alert(error.message);
  }
  finally { stopSending(saveWeeklyScheduleButton); }
}

function setupAddStaffForm() {
  if (!addStaffButton) return;

  addStaffButton.addEventListener("click", addStaff);

  if (newCommuteMethod) {
    newCommuteMethod.addEventListener("change", updateNewStaffParkingFieldState);
  }
  if (newWarehouseUnder) {
    newWarehouseUnder.addEventListener("change", updateNewStaffParkingFieldState);
  }
  if (newParkingNumber) {
    newParkingNumber.addEventListener("input", () => {
      newParkingNumber.value = normalizeParkingNumberInput(newParkingNumber.value);
    });
  }
  setupParkingWeekdayPanel(newParkingWeekdayToggle, newParkingWeekdayPanel, newParkingNumber);
  updateNewStaffParkingFieldState();
  updateRegistrationEditControlsState();
}

function updateNewStaffParkingFieldState() {
  if (!newParkingNumber) return;
  const isCar = !newCommuteMethod || newCommuteMethod.value === "車";
  const usesWarehouseUnder = Boolean(isCar && newWarehouseUnder && newWarehouseUnder.checked);
  if (newWarehouseUnder) {
    newWarehouseUnder.disabled = isSending || !isCar;
    if (!isCar) newWarehouseUnder.checked = false;
  }
  newParkingNumber.disabled = isSending || !isCar || usesWarehouseUnder;
  newParkingNumber.required = isCar && !usesWarehouseUnder;
  if (!isCar || usesWarehouseUnder) newParkingNumber.value = "";
  newParkingNumber.placeholder = !isCar ? "車通勤以外は入力不要" : usesWarehouseUnder ? "乙部在庫倉庫下を使用" : "例：13";
  setParkingWeekdayControlState(newParkingWeekdayToggle, newParkingWeekdayPanel, newParkingNumber, isCar && !usesWarehouseUnder);
}

function normalizeParkingNumberInput(value) {
  return String(value || "")
    .replace(/[０-９]/g, (char) => String(char.charCodeAt(0) - 0xFEE0))
    .replace(/\D/g, "")
    .slice(0, 2);
}


const PARKING_WEEKDAY_KEYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];

function getParkingWeekdayInputs(panel) {
  if (!panel) return [];
  return Array.from(panel.querySelectorAll("input[data-parking-day]"));
}

function setupParkingWeekdayPanel(toggleButton, panel, baseInput) {
  if (!toggleButton || !panel) return;
  toggleButton.addEventListener("click", () => {
    if (toggleButton.disabled) return;
    const nextOpen = panel.hidden;
    panel.hidden = !nextOpen;
    toggleButton.setAttribute("aria-expanded", nextOpen ? "true" : "false");
    if (nextOpen) updateParkingWeekdayPlaceholders(panel, baseInput && baseInput.value);
  });
  getParkingWeekdayInputs(panel).forEach((input) => {
    input.addEventListener("input", () => {
      input.value = normalizeParkingNumberInput(input.value);
    });
  });
  if (baseInput) {
    baseInput.addEventListener("input", () => updateParkingWeekdayPlaceholders(panel, baseInput.value));
  }
}

function updateParkingWeekdayPlaceholders(panel, baseValue) {
  const base = normalizeParkingNumberInput(baseValue);
  getParkingWeekdayInputs(panel).forEach((input) => {
    input.placeholder = base ? `基本:${base}` : "基本";
  });
}

function setParkingWeekdayValues(panel, values) {
  const source = values && typeof values === "object" ? values : {};
  getParkingWeekdayInputs(panel).forEach((input) => {
    const dayKey = String(input.dataset.parkingDay || "");
    input.value = normalizeParkingNumberInput(source[dayKey] || "");
  });
}

function collectParkingByDay(panel) {
  const result = {};
  getParkingWeekdayInputs(panel).forEach((input) => {
    const dayKey = String(input.dataset.parkingDay || "");
    if (!PARKING_WEEKDAY_KEYS.includes(dayKey)) return;
    const value = normalizeParkingNumberInput(input.value);
    if (value) result[dayKey] = value;
  });
  return result;
}

function validateParkingByDay(panel) {
  const inputs = getParkingWeekdayInputs(panel);
  for (const input of inputs) {
    const value = normalizeParkingNumberInput(input.value);
    if (!value) continue;
    const number = Number(value);
    if (!Number.isInteger(number) || number < 1 || number > 32) {
      return { ok: false, input, dayKey: String(input.dataset.parkingDay || "") };
    }
  }
  return { ok: true };
}

function setParkingWeekdayControlState(toggleButton, panel, baseInput, enabled) {
  if (toggleButton) toggleButton.disabled = !enabled || isSending;
  getParkingWeekdayInputs(panel).forEach((input) => {
    input.disabled = !enabled || isSending;
  });
  updateParkingWeekdayPlaceholders(panel, baseInput && baseInput.value);
}

function resetParkingWeekdayPanel(toggleButton, panel) {
  setParkingWeekdayValues(panel, {});
  if (panel) panel.hidden = true;
  if (toggleButton) toggleButton.setAttribute("aria-expanded", "false");
}

function isParkingConflictMessage(messageText) {
  const text = String(messageText || "");
  return text.includes("駐車場番号") && (text.includes("使用中") || text.includes("使用予定") || text.includes("重複"));
}


function setupRegistrationEditForm() {
  if (reloadRegistrationButton) {
    reloadRegistrationButton.addEventListener("click", () => {
      if (!selectedEmployee) {
        showMessage("先に変更するスタッフを選んでね。", "error");
        return;
      }
      loadSelectedRegistration(selectedEmployee, true);
    });
  }

  if (saveRegistrationButton) saveRegistrationButton.addEventListener("click", saveRegistrationDetails);
  if (applyRegistrationBulkTimeButton) applyRegistrationBulkTimeButton.addEventListener("click", applyRegistrationBulkTimeToMondayThroughSaturday);

  if (editRegistrationCommuteMethod) {
    editRegistrationCommuteMethod.addEventListener("change", updateRegistrationParkingFieldState);
  }
  if (editRegistrationWarehouseUnder) {
    editRegistrationWarehouseUnder.addEventListener("change", updateRegistrationParkingFieldState);
  }
  if (editRegistrationParkingNumber) {
    editRegistrationParkingNumber.addEventListener("input", () => {
      editRegistrationParkingNumber.value = normalizeParkingNumberInput(editRegistrationParkingNumber.value);
    });
  }
  setupParkingWeekdayPanel(editParkingWeekdayToggle, editParkingWeekdayPanel, editRegistrationParkingNumber);

  updateRegistrationParkingFieldState();
  updateRegistrationEditControlsState();
}

function setRegistrationEditStatus(text, type = "neutral") {
  if (!registrationEditStatus) return;
  registrationEditStatus.textContent = text;
  registrationEditStatus.className = `registration-edit-status ${type}`;
}

function resetRegistrationEditView(emp) {
  registrationLoadToken += 1;
  registrationOriginalEmployeeNo = "";
  registrationOriginalName = "";

  if (registrationTargetEmployee) {
    registrationTargetEmployee.textContent = emp ? `${emp.no} ${emp.name}` : "未選択";
  }

  renderScheduleGrid(registrationWeeklyScheduleGrid, getDefaultWeeklySchedule());
  if (editRegistrationEmploymentType) editRegistrationEmploymentType.value = "社員";
  if (editRegistrationStaffName) editRegistrationStaffName.value = emp ? emp.name : "";
  if (editRegistrationEmployeeNo) editRegistrationEmployeeNo.value = emp ? emp.no : "";
  if (editRegistrationCommuteMethod) editRegistrationCommuteMethod.value = "";
  if (editRegistrationParkingNumber) editRegistrationParkingNumber.value = "";
  if (editRegistrationWarehouseUnder) editRegistrationWarehouseUnder.checked = false;
  resetParkingWeekdayPanel(editParkingWeekdayToggle, editParkingWeekdayPanel);
  if (editRegistrationStartTime) editRegistrationStartTime.value = "08:00";
  if (editRegistrationEndTime) editRegistrationEndTime.value = "17:00";
  if (editRegistrationBreakMinutes) editRegistrationBreakMinutes.value = "60";
  if (editRegistrationBulkTimeInput) editRegistrationBulkTimeInput.value = "08:00";
  updateDerivedSchedulePreviewForGrid(registrationWeeklyScheduleGrid);
  updateRegistrationParkingFieldState();
  updateRegistrationEditControlsState();

  if (!emp) {
    setRegistrationEditStatus("スタッフを選択してください。", "neutral");
    return;
  }

  setRegistrationEditStatus("登録内容を読み込み中...", "loading");
  loadSelectedRegistration(emp, false);
}

async function loadSelectedRegistration(emp, showResultMessage) {
  if (!emp) return;
  const checkedNo = normalizeEmployeeNo(emp.no);
  const token = ++registrationLoadToken;
  setRegistrationEditStatus(`${emp.name}の登録内容を読み込み中...`, "loading");
  updateRegistrationEditControlsState();

  try {
    const result = await postToScript({
      mode: "getStaffRegistration",
      employeeNo: checkedNo,
      name: emp.name,
      appVersion: APP_VERSION,
    });

    if (!result || !result.ok) {
      throw new Error((result && result.message) || "登録内容を取得できませんでした。");
    }
    if (token !== registrationLoadToken) return;
    if (!selectedEmployee || normalizeEmployeeNo(selectedEmployee.no) !== checkedNo) return;

    const registration = result.registration || result;
    defaultStaffRegistrationCache.set(checkedNo, registration);
    updateDefaultStaffRegistrationSummaryDisplay();
    registrationOriginalEmployeeNo = normalizeEmployeeNo(registration.employeeNo || checkedNo);
    registrationOriginalName = String(registration.staffName || registration.name || emp.name).trim();

    if (registrationTargetEmployee) registrationTargetEmployee.textContent = `${registrationOriginalEmployeeNo} ${registrationOriginalName}`;
    if (editRegistrationEmploymentType) editRegistrationEmploymentType.value = registration.employmentType || "社員";
    if (editRegistrationStaffName) editRegistrationStaffName.value = registrationOriginalName;
    if (editRegistrationEmployeeNo) editRegistrationEmployeeNo.value = registrationOriginalEmployeeNo;
    if (editRegistrationCommuteMethod) editRegistrationCommuteMethod.value = registration.commuteMethod || (registration.parkingNumber ? "車" : "");
    if (editRegistrationParkingNumber) editRegistrationParkingNumber.value = normalizeParkingNumberInput(registration.parkingNumber || "");
    if (editRegistrationWarehouseUnder) editRegistrationWarehouseUnder.checked = Boolean(registration.warehouseUnder);
    setParkingWeekdayValues(editParkingWeekdayPanel, registration.parkingByDay || {});
    const hasParkingDayOverrides = Object.keys(registration.parkingByDay || {}).some((key) => Boolean(registration.parkingByDay[key]));
    if (editParkingWeekdayPanel) editParkingWeekdayPanel.hidden = !hasParkingDayOverrides;
    if (editParkingWeekdayToggle) editParkingWeekdayToggle.setAttribute("aria-expanded", hasParkingDayOverrides ? "true" : "false");
    if (editRegistrationStartTime) editRegistrationStartTime.value = normalizeScheduleTimeForDisplay(registration.startTime) || "08:00";
    if (editRegistrationEndTime) editRegistrationEndTime.value = normalizeScheduleTimeForDisplay(registration.endTime) || "17:00";
    if (editRegistrationBreakMinutes) editRegistrationBreakMinutes.value = String(registration.breakMinutes ?? 60);
    if (editRegistrationBulkTimeInput) editRegistrationBulkTimeInput.value = normalizeScheduleTimeForDisplay(registration.startTime) || "08:00";
    renderScheduleGrid(registrationWeeklyScheduleGrid, registration.weeklySchedule || registration.schedule || getDefaultWeeklySchedule());
    updateRegistrationParkingFieldState();
    updateRegistrationEditControlsState();
    setRegistrationEditStatus("登録済み内容を読み込みました。変更後に保存ボタンを押してください。", "ok");

    if (showResultMessage) showMessage(`${registrationOriginalName}の登録内容を再読込しました。`, "ok");
  } catch (error) {
    if (token !== registrationLoadToken) return;
    console.error(error);
    registrationOriginalEmployeeNo = "";
    if (checkedNo === getDefaultEmployeeNo()) {
      defaultStaffRegistrationCache.set(checkedNo, null);
      updateDefaultStaffRegistrationSummaryDisplay();
    }
    setRegistrationEditStatus(`読み込みに失敗しました：${error.message}`, "error");
    updateRegistrationEditControlsState();
    if (showResultMessage) handleError(error);
  }
}

function applyRegistrationBulkTimeToMondayThroughSaturday() {
  if (!registrationWeeklyScheduleGrid || !editRegistrationBulkTimeInput) return;
  const timeValue = applyTimeToMondayThroughSaturday(registrationWeeklyScheduleGrid, editRegistrationBulkTimeInput.value);
  showMessage(`登録内容変更の月曜日〜土曜日へ ${timeValue} を一括反映しました。最後に保存ボタンを押してね。`, "ok");
}

function updateRegistrationParkingFieldState() {
  if (!editRegistrationParkingNumber) return;
  const isCar = !editRegistrationCommuteMethod || editRegistrationCommuteMethod.value === "車";
  const hasTarget = Boolean(selectedEmployee && registrationOriginalEmployeeNo);
  const usesWarehouseUnder = Boolean(isCar && editRegistrationWarehouseUnder && editRegistrationWarehouseUnder.checked);
  if (editRegistrationWarehouseUnder) {
    editRegistrationWarehouseUnder.disabled = isSending || !hasTarget || !isCar;
    if (!isCar) editRegistrationWarehouseUnder.checked = false;
  }
  editRegistrationParkingNumber.disabled = isSending || !hasTarget || !isCar || usesWarehouseUnder;
  editRegistrationParkingNumber.required = isCar && !usesWarehouseUnder;
  if (!isCar || usesWarehouseUnder) editRegistrationParkingNumber.value = "";
  editRegistrationParkingNumber.placeholder = !isCar ? "車通勤以外は入力不要" : usesWarehouseUnder ? "乙部在庫倉庫下を使用" : "例：13";
  setParkingWeekdayControlState(editParkingWeekdayToggle, editParkingWeekdayPanel, editRegistrationParkingNumber, hasTarget && isCar && !usesWarehouseUnder);
}

function updateRegistrationEditControlsState() {
  const disabled = isSending || !selectedEmployee || !registrationOriginalEmployeeNo;
  [
    editRegistrationEmploymentType,
    editRegistrationStaffName,
    editRegistrationEmployeeNo,
    editRegistrationCommuteMethod,
    editRegistrationWarehouseUnder,
    editRegistrationStartTime,
    editRegistrationEndTime,
    editRegistrationBreakMinutes,
    editRegistrationBulkTimeInput,
    applyRegistrationBulkTimeButton,
    saveRegistrationButton,
  ].forEach((control) => {
    if (control) control.disabled = disabled;
  });

  if (reloadRegistrationButton) reloadRegistrationButton.disabled = isSending || !selectedEmployee;
  if (registrationWeeklyScheduleGrid) {
    registrationWeeklyScheduleGrid.querySelectorAll(".weekly-schedule-row").forEach((row) => {
      const off = row.querySelector(".schedule-off");
      const time = row.querySelector(".schedule-time");
      if (off) off.disabled = disabled;
      if (time) time.disabled = disabled || Boolean(off && off.checked);
    });
  }
  updateRegistrationParkingFieldState();
}

async function saveRegistrationDetails() {
  if (isSending) return;
  if (!selectedEmployee || !registrationOriginalEmployeeNo) {
    showMessage("先に変更するスタッフを選び、登録内容を読み込んでね。", "error");
    return;
  }

  const employmentType = String(editRegistrationEmploymentType && editRegistrationEmploymentType.value || "").trim();
  const name = String(editRegistrationStaffName && editRegistrationStaffName.value || "").trim();
  const employeeNo = normalizeEmployeeNo(editRegistrationEmployeeNo && editRegistrationEmployeeNo.value);
  const commuteMethod = String(editRegistrationCommuteMethod && editRegistrationCommuteMethod.value || "").trim();
  const warehouseUnder = Boolean(editRegistrationWarehouseUnder && editRegistrationWarehouseUnder.checked);
  const parkingNumber = normalizeParkingNumberInput(editRegistrationParkingNumber && editRegistrationParkingNumber.value);
  const parkingByDay = collectParkingByDay(editParkingWeekdayPanel);
  const startTime = String(editRegistrationStartTime && editRegistrationStartTime.value || "").trim();
  const endTime = String(editRegistrationEndTime && editRegistrationEndTime.value || "").trim();
  const breakMinutes = normalizeBreakMinutes(editRegistrationBreakMinutes && editRegistrationBreakMinutes.value);
  const weeklySchedule = collectWeeklySchedule(registrationWeeklyScheduleGrid);

  if (!["社員", "パート"].includes(employmentType)) {
    showMessage("雇用形態を選んでね。", "error");
    return;
  }
  if (!name) {
    showMessage("スタッフ名を入力してね。", "error");
    return;
  }
  if (!employeeNo || employeeNo === "000") {
    showMessage("社員番号を入力してね。", "error");
    return;
  }
  if (!["車", "徒歩", "公共交通機関"].includes(commuteMethod)) {
    showMessage("通勤方法を選んでね。", "error");
    return;
  }
  if (commuteMethod === "車" && !warehouseUnder) {
    const no = Number(parkingNumber);
    if (!parkingNumber || !Number.isInteger(no) || no < 1 || no > 32) {
      showMessage("車通勤は、駐車場番号1～32または乙部在庫倉庫下を選んでね。", "error");
      if (editRegistrationParkingNumber) editRegistrationParkingNumber.focus();
      return;
    }
    const parkingByDayValidation = validateParkingByDay(editParkingWeekdayPanel);
    if (!parkingByDayValidation.ok) {
      showMessage("曜日別の駐車場番号は1～32で入力してね。", "error");
      if (parkingByDayValidation.input) parkingByDayValidation.input.focus();
      return;
    }
  }
  if (!startTime || !endTime) {
    showMessage("基本の出勤時間と退勤時間を入力してね。", "error");
    return;
  }
  if (breakMinutes === null) {
    showMessage("休憩時間は0以上の分数で入力してね。", "error");
    return;
  }
  const basePattern = getBaseWorkPatternForGrid(registrationWeeklyScheduleGrid);
  if (!basePattern || !basePattern.valid) {
    showMessage("基本の出退勤時間から休憩時間を引いた実働が0分以下です。基本時間と休憩時間を確認してね。", "error");
    return;
  }
  const invalidDay = Object.keys(weeklySchedule).find((day) => !weeklySchedule[day].isOff && !weeklySchedule[day].startTime);
  if (invalidDay) {
    showMessage("出勤日にする曜日は出勤時間を入力してね。", "error");
    return;
  }

  const identityChanged = employeeNo !== registrationOriginalEmployeeNo || normalizeName(name) !== normalizeName(registrationOriginalName);
  const confirmText = identityChanged
    ? `${registrationOriginalEmployeeNo} ${registrationOriginalName}\nから\n${employeeNo} ${name}\nへ識別情報を含めて登録内容を変更しますか？`
    : `${employeeNo} ${name} の登録内容を保存しますか？`;
  if (!window.confirm(confirmText)) return;

  const oldEmployeeNo = registrationOriginalEmployeeNo;
  const oldName = registrationOriginalName;
  const wasDefaultEmployee = getDefaultEmployeeNo() === oldEmployeeNo;
  startSending(saveRegistrationButton, "登録内容を保存中...");
  setRegistrationEditStatus("登録内容を保存中...", "loading");

  try {
    const result = await postToScript({
      mode: "updateStaffRegistration",
      originalEmployeeNo: oldEmployeeNo,
      originalName: oldName,
      employmentType,
      name,
      employeeNo,
      commuteMethod,
      parkingNumber: commuteMethod === "車" && !warehouseUnder ? parkingNumber : "",
      parkingByDay: commuteMethod === "車" && !warehouseUnder ? parkingByDay : {},
      warehouseUnder: commuteMethod === "車" && warehouseUnder,
      startTime,
      endTime,
      breakMinutes,
      weeklySchedule,
      appVersion: APP_VERSION,
      userAgent: navigator.userAgent,
    });

    if (!result || !result.ok) throw new Error((result && result.message) || "登録内容を保存できませんでした。");

    const savedNo = normalizeEmployeeNo(result.employeeNo || employeeNo);
    const savedName = String(result.staffName || name).trim();
    // 保存成功時は表示用キャッシュを破棄。既存の登録内容再読込で表示を更新します。
    defaultStaffRegistrationCache.delete(oldEmployeeNo);
    defaultStaffRegistrationCache.delete(savedNo);
    if (wasDefaultEmployee) localStorage.setItem(DEFAULT_EMPLOYEE_KEY, savedNo);
    if (selectedSheetEmployeeNos.has(oldEmployeeNo)) {
      selectedSheetEmployeeNos.delete(oldEmployeeNo);
      selectedSheetEmployeeNos.add(savedNo);
    }

    await refreshEmployeesFromScript(false);
    const savedEmployee = EMPLOYEES.find((item) => item.no === savedNo) || { no: savedNo, name: savedName, sheetName: savedName, sheetUrl: "" };
    if (employeeSearchInput) employeeSearchInput.value = "";
    selectEmployee(savedEmployee);
    buildEmployeeSelector("");
    renderSheetStaffChecklist();
    setRegistrationEditStatus("登録内容を保存しました。最新情報を再読込しています。", "ok");
    handleResult(result, `${savedName}の登録内容を更新しました。`);
  } catch (error) {
    handleError(error);
    setRegistrationEditStatus(`保存に失敗しました：${error.message}`, "error");
    if (isParkingConflictMessage(error && error.message)) window.alert(error.message);
  } finally {
    stopSending(saveRegistrationButton);
  }
}


function setupRetireStaff() {
  if (!retireStaffButton) return;

  retireStaffButton.addEventListener("click", retireSelectedStaff);

  if (retireKeyInput) {
    retireKeyInput.addEventListener("input", updateRetireButtonState);
    updateRetireButtonState();
  }
}

function updateRetireButtonState() {
  if (!retireStaffButton || !retireKeyInput) return;

  retireStaffButton.disabled = retireKeyInput.value.trim() !== "otobe" || isSending;
}

async function retireSelectedStaff() {
  if (isSending) {
    showMessage("今処理中だから、少し待ってね。", "loading");
    return;
  }

  if (!selectedEmployee) {
    showMessage("退職処理するスタッフを選んでね。", "error");
    return;
  }

  const retireKey = retireKeyInput ? retireKeyInput.value.trim() : "";

  if (retireKey !== "otobe") {
    showMessage("退職処理をするには、合言葉 otobe を入力してね。", "error");
    updateRetireButtonState();
    return;
  }

  const ok = window.confirm(`${selectedEmployee.name} を退職扱いにします。過去データは消さず、スタッフボタンから非表示にします。よろしいですか？`);

  if (!ok) return;

  startSending(retireStaffButton, "退職処理中...");

  try {
    const result = await postToScript({
      mode: "retireStaff",
      name: selectedEmployee.name,
      employeeNo: selectedEmployee.no,
      sheetName: selectedEmployee.sheetName,
      hideSheet: true,
      retireKey,
      appVersion: APP_VERSION,
    });

    handleResult(result, `${selectedEmployee.name}を退職扱いにしました。`);

    const retiredNo = selectedEmployee.no;
    removeExtraEmployee(retiredNo);
    if (normalizeEmployeeNo(localStorage.getItem(DEFAULT_EMPLOYEE_KEY)) === retiredNo) {
      localStorage.removeItem(DEFAULT_EMPLOYEE_KEY);
    }
    await refreshEmployeesFromScript(true);

    if (retireKeyInput) {
      retireKeyInput.value = "";
      updateRetireButtonState();
    }

    if (!EMPLOYEES.length) {
      selectedEmployee = null;
      selectedEmployeeText.textContent = "未選択";
      if (retireTargetEmployee) retireTargetEmployee.textContent = "未選択";
      buildEmployeeSelector("");
      if (todayStatus) todayStatus.textContent = "在籍スタッフがいません。";
      setYesterdayAlertVisible(false);
      return;
    }

    buildEmployeeSelector("");
    selectEmployee(EMPLOYEES[0]);
    buildEmployeeSelector("");
  } catch (error) {
    handleError(error);
  } finally {
    stopSending(retireStaffButton);
  }
}

async function addStaff() {
  if (isSending) {
    showMessage("今処理中だから、少し待ってね。", "loading");
    return;
  }

  const employmentType = newEmploymentType.value;
  const name = newStaffName.value.trim();
  const employeeNo = normalizeEmployeeNo(newEmployeeNo.value);
  const commuteMethod = newCommuteMethod ? newCommuteMethod.value : "車";
  const warehouseUnder = Boolean(newWarehouseUnder && newWarehouseUnder.checked);
  const parkingNumber = normalizeParkingNumberInput(newParkingNumber ? newParkingNumber.value : "");
  const parkingByDay = collectParkingByDay(newParkingWeekdayPanel);
  const startTime = newStartTime.value;
  const endTime = newEndTime.value;
  const breakMinutes = normalizeBreakMinutes(newBreakMinutes ? newBreakMinutes.value : "60");
  const weeklySchedule = collectWeeklySchedule(newStaffWeeklyScheduleGrid);

  if (!employmentType) {
    showMessage("雇用形態を選んでね。", "error");
    return;
  }

  if (!name) {
    showMessage("スタッフ名を入力してね。", "error");
    return;
  }

  if (!employeeNo || employeeNo === "000") {
    showMessage("社員番号を入力してね。", "error");
    return;
  }

  if (!["車", "徒歩", "公共交通機関"].includes(commuteMethod)) {
    showMessage("通勤方法を選んでね。", "error");
    return;
  }

  if (commuteMethod === "車" && !warehouseUnder) {
    const parkingNo = Number(parkingNumber);
    if (!parkingNumber || !Number.isInteger(parkingNo) || parkingNo < 1 || parkingNo > 32) {
      showMessage("車通勤は、駐車場番号1～32または乙部在庫倉庫下を選んでね。", "error");
      if (newParkingNumber) newParkingNumber.focus();
      return;
    }
    const parkingByDayValidation = validateParkingByDay(newParkingWeekdayPanel);
    if (!parkingByDayValidation.ok) {
      showMessage("曜日別の駐車場番号は1～32で入力してね。", "error");
      if (parkingByDayValidation.input) parkingByDayValidation.input.focus();
      return;
    }
  }

  if (!startTime || !endTime) {
    showMessage("基本の出勤時間と退勤時間を入力してね。", "error");
    return;
  }

  if (breakMinutes === null) {
    showMessage("休憩時間は0以上の分数で入力してね。", "error");
    return;
  }

  const basePattern = getBaseWorkPatternForGrid(newStaffWeeklyScheduleGrid);
  if (!basePattern || !basePattern.valid) {
    showMessage("基本の出退勤時間から休憩時間を引いた実働が0分以下です。基本時間と休憩時間を確認してね。", "error");
    return;
  }

  const invalidScheduleDay = Object.keys(weeklySchedule).find((day) => !weeklySchedule[day].isOff && !weeklySchedule[day].startTime);
  if (invalidScheduleDay) {
    showMessage("初回の曜日別勤務設定で、出勤日にする曜日の出勤時間を入力してね。", "error");
    return;
  }

  if (EMPLOYEES.some((emp) => emp.no === employeeNo || normalizeName(emp.name) === normalizeName(name))) {
    showMessage("同じ社員番号または名前のスタッフが既に画面にあります。", "error");
    return;
  }

  startSending(addStaffButton, "新規スタッフ登録中...");

  try {
    const result = await postToScript({
      mode: "addStaff",
      employmentType,
      name,
      employeeNo,
      commuteMethod,
      parkingNumber: commuteMethod === "車" && !warehouseUnder ? parkingNumber : "",
      parkingByDay: commuteMethod === "車" && !warehouseUnder ? parkingByDay : {},
      warehouseUnder: commuteMethod === "車" && warehouseUnder,
      startTime,
      endTime,
      breakMinutes,
      weeklySchedule,
      appVersion: APP_VERSION,
      userAgent: navigator.userAgent,
    });

    handleResult(result, `${name}を登録しました。`);

    const newEmp = {
      name: result.staffName || name,
      no: result.employeeNo || employeeNo,
      sheetName: result.sheetName || name,
      sheetUrl: "",
    };

    saveExtraEmployee(newEmp);

    try {
      await refreshEmployeesFromScript(false);
    } catch (error) {
      loadEmployees();
    }

    buildEmployeeSelector("");
    selectEmployee(EMPLOYEES.find((emp) => emp.no === newEmp.no) || newEmp);
    buildEmployeeSelector("");

    newStaffName.value = "";
    newEmployeeNo.value = "";
    if (newCommuteMethod) newCommuteMethod.value = "車";
    if (newWarehouseUnder) newWarehouseUnder.checked = false;
    if (newParkingNumber) newParkingNumber.value = "";
    resetParkingWeekdayPanel(newParkingWeekdayToggle, newParkingWeekdayPanel);
    newStartTime.value = "08:00";
    newEndTime.value = "17:00";
    if (newBreakMinutes) newBreakMinutes.value = "60";
    updateNewStaffParkingFieldState();
    renderScheduleGrid(newStaffWeeklyScheduleGrid, getDefaultWeeklySchedule());

    if (todayStatus) todayStatus.textContent = `${newEmp.name} を新規登録しました。`;
  } catch (error) {
    handleError(error);
    if (isParkingConflictMessage(error && error.message)) {
      window.alert(error.message);
    }
  } finally {
    stopSending(addStaffButton);
  }
}

function canSend(action) {
  if (isSending) {
    showMessage("今処理中だから、少し待ってね。", "loading");
    return false;
  }

  if (!selectedEmployee) {
    showMessage("先にスタッフを選んでね。", "error");
    return false;
  }

  if (!ACTIONS.includes(action)) {
    showMessage("出勤・退勤・現刻出勤・途中退社・有給・出張のどれかを選んでね。", "error");
    return false;
  }

  if (!isEndpointSet()) {
    showMessage("app.jsにApps ScriptのURLを設定してね。", "error");
    return false;
  }

  return true;
}

function startSending(button, text) {
  isSending = true;
  setControlsDisabled(true);
  updateAkugyoLeaveCalendarButtonState();
  setButtonLoading(button, true);
  showMessage(text, "loading");
}

function stopSending(button) {
  setButtonLoading(button, false);
  isSending = false;
  setControlsDisabled(false);
  updateRetireButtonState();
  updateShowAllSheetsButtonState();
  buildEmployeeSelector(employeeSearchInput ? employeeSearchInput.value : "");
  updateSheetOpenSelectionState();
  updateSelectedEmployeeAccessLock();
  updateNewStaffParkingFieldState();
  updateRegistrationEditControlsState();
  updateAkugyoLeaveCalendarButtonState();
}

function setControlsDisabled(disabled) {
  if (employeeSearchInput) employeeSearchInput.disabled = disabled;
  if (employeeSelect) employeeSelect.disabled = disabled || !employeeSelect.options.length;
  actionButtons.querySelectorAll("button").forEach((button) => { button.disabled = disabled; });
  if (breakSelect) breakSelect.disabled = disabled;
  editUpdateButton.disabled = disabled;
  if (editDeleteButton) editDeleteButton.disabled = disabled;
  editDate.disabled = disabled;
  editTime.disabled = disabled;

  if (addStaffButton) addStaffButton.disabled = disabled;
  if (retireStaffButton) retireStaffButton.disabled = disabled || (retireKeyInput && retireKeyInput.value.trim() !== "otobe");
  if (retireKeyInput) retireKeyInput.disabled = disabled;
  if (newEmploymentType) newEmploymentType.disabled = disabled;
  if (newStaffName) newStaffName.disabled = disabled;
  if (newEmployeeNo) newEmployeeNo.disabled = disabled;
  if (newCommuteMethod) newCommuteMethod.disabled = disabled;
  if (newWarehouseUnder) newWarehouseUnder.disabled = disabled || (newCommuteMethod && newCommuteMethod.value !== "車");
  if (newParkingNumber) newParkingNumber.disabled = disabled || (newCommuteMethod && newCommuteMethod.value !== "車") || Boolean(newWarehouseUnder && newWarehouseUnder.checked);
  if (newStartTime) newStartTime.disabled = disabled;
  if (newEndTime) newEndTime.disabled = disabled;
  if (newBreakMinutes) newBreakMinutes.disabled = disabled;
  [
    editRegistrationEmploymentType,
    editRegistrationStaffName,
    editRegistrationEmployeeNo,
    editRegistrationCommuteMethod,
    editRegistrationWarehouseUnder,
    editRegistrationStartTime,
    editRegistrationEndTime,
    editRegistrationBreakMinutes,
    editRegistrationBulkTimeInput,
  ].forEach((control) => { if (control) control.disabled = disabled || !registrationOriginalEmployeeNo; });
  if (saveRegistrationButton) saveRegistrationButton.disabled = disabled || !registrationOriginalEmployeeNo;
  if (reloadRegistrationButton) reloadRegistrationButton.disabled = disabled || !selectedEmployee;
  if (applyRegistrationBulkTimeButton) applyRegistrationBulkTimeButton.disabled = disabled || !registrationOriginalEmployeeNo;
  if (correctionWeek40OverInput) correctionWeek40OverInput.disabled = disabled;
  if (correctionActionButtons) correctionActionButtons.querySelectorAll("button").forEach((button) => { button.disabled = disabled; });
  if (saveWeeklyScheduleButton) saveWeeklyScheduleButton.disabled = disabled || !selectedEmployee;
  if (bulkScheduleTimeInput) bulkScheduleTimeInput.disabled = disabled;
  if (applyBulkScheduleTimeButton) applyBulkScheduleTimeButton.disabled = disabled || !selectedEmployee;
  if (applyNewStaffStartTimeButton) applyNewStaffStartTimeButton.disabled = disabled;
  updateDefaultEmployeeRegistrationUi();
  [weeklyScheduleGrid, newStaffWeeklyScheduleGrid, registrationWeeklyScheduleGrid].forEach((grid) => {
    if (!grid) return;
    grid.querySelectorAll(".weekly-schedule-row").forEach((row) => {
    const off = row.querySelector(".schedule-off");
    const time = row.querySelector(".schedule-time");
    if (off) off.disabled = disabled;
      if (time) time.disabled = disabled || Boolean(off && off.checked);
    });
  });
  if (adminOpenKeyInput) adminOpenKeyInput.disabled = disabled;
  if (showAllSheetsButton) showAllSheetsButton.disabled = disabled || (adminOpenKeyInput && adminOpenKeyInput.value.trim() !== "open");
  updateSheetOpenSelectionState();
  updateNewStaffParkingFieldState();
  updateRegistrationEditControlsState();
  updateSelectedEmployeeAccessLock();
}

function setButtonLoading(button, isLoading) {
  if (!button) return;
  button.classList.toggle("is-loading", isLoading);
}

function postToScript(payload, options) {
  const isBackground = Boolean(options && options.priority === "background");

  // 裏取得も直列キューには入れず直接送信します。
  // 起動時listStaffはskipMaintenance=trueで軽量化済みです。
  // 複数端末・同時書込の排他制御はApps Script側のScriptLockで行います。
  return executeScriptRequest(
    payload,
    isBackground ? BACKGROUND_SCRIPT_TIMEOUT_MS : FOREGROUND_SCRIPT_TIMEOUT_MS
  );
}

function executeScriptRequest(payload, timeoutMs) {
  return new Promise((resolve, reject) => {
    const callbackName = `timecardCallback_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    const script = document.createElement("script");
    const timer = window.setTimeout(() => {
      cleanup();
      reject(new Error("Apps Scriptから応答がありませんでした。デプロイURLと公開設定を確認してね。"));
    }, Math.max(30000, Number(timeoutMs) || 30000));

    function cleanup() {
      window.clearTimeout(timer);
      delete window[callbackName];
      if (script.parentNode) {
        script.parentNode.removeChild(script);
      }
    }

    window[callbackName] = (result) => {
      cleanup();
      resolve(result);
    };

    const safePayload = { ...payload };
    delete safePayload.userAgent;

    const params = new URLSearchParams();
    params.set("callback", callbackName);
    params.set("payload", JSON.stringify(safePayload));
    params.set("_", String(Date.now()));

    script.onerror = () => {
      cleanup();
      reject(new Error("Apps Scriptを読み込めませんでした。ウェブアプリURLか公開設定を確認してね。"));
    };

    script.src = `${ENDPOINT_URL}?${params.toString()}`;
    document.body.appendChild(script);
  });
}

function handleResult(result, successMessage) {
  if (!result || !result.ok) {
    throw new Error((result && result.message) || "更新に失敗しました。");
  }

  // Apps Scriptから返る詳細ログ文は長いため、画面には短い成功文だけ表示します。
  showMessage(successMessage || "処理が完了しました。", "ok");
}

function handleError(error) {
  console.error(error);
  showMessage(`処理できませんでした：${error.message}`, "error");
}

function isEndpointSet() {
  return ENDPOINT_URL && !ENDPOINT_URL.includes("ここに");
}

function setUpdateStatus(text, status) {
  if (!updateStatus) return;

  updateStatus.textContent = text;
  updateStatus.className = `update-status ${status || "neutral"}`.trim();
  updateStatus.classList.remove("flash");
  void updateStatus.offsetWidth;
  updateStatus.classList.add("flash");
}

function showMessage(text, status) {
  message.textContent = text;
  message.className = `message ${status || ""}`.trim();
  message.classList.remove("flash");
  void message.offsetWidth;
  message.classList.add("flash");
}

function roundDownToQuarter(date) {
  const copied = new Date(date);
  const minutes = copied.getMinutes();
  copied.setMinutes(Math.floor(minutes / 15) * 15, 0, 0);
  return copied;
}

function formatDateInput(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatTimeInput(date) {
  const h = String(date.getHours()).padStart(2, "0");
  const m = String(date.getMinutes()).padStart(2, "0");
  return `${h}:${m}`;
}

function normalizeEmployeeNo(value) {
  const text = String(value || "").trim().replace(/\.0$/, "");
  return text ? text.padStart(3, "0") : "";
}

function normalizeBreakMinutes(value) {
  const text = String(value ?? "").trim();

  if (text === "") return null;

  const num = Number(text);

  if (!Number.isFinite(num) || num < 0) return null;

  return Math.round(num);
}

function normalizeName(value) {
  return String(value || "").replace(/\s/g, "");
}