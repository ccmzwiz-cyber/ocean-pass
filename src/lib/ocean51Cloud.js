import { supabase, isSupabaseConfigured } from './supabase';

export function canSyncCloud(user) {
  return Boolean(isSupabaseConfigured && supabase && user?.id);
}

// --- 행(Row) <-> 앱 상태 매핑 헬퍼 ---
export function mapMemberRow(row) {
  return {
    id: row.id,
    authUserId: row.auth_user_id,
    email: row.email || '',
    name: row.name || '',
    grade: row.grade ?? null,
    courseEndedOn: row.course_ended_on,
    nickname: row.nickname || '',
    provider: row.provider || 'google',
    oceanPass: row.ocean_pass ?? 0,
    servicePass: row.service_pass ?? 0,
    grantedCourses: Array.isArray(row.granted_courses) ? row.granted_courses : [],
    joinedAt: row.joined_at
  };
}

export function mapBookingRow(row) {
  return {
    id: row.id,
    memberId: row.member_id || null,
    authUserId: row.auth_user_id,
    trainingId: row.training_id,
    tourId: row.tour_id,
    date: row.booking_date,
    applicantName: row.applicant_name || '',
    category: row.category,
    // Older reservations and rescheduled lessons can carry the previous label.
    customTitle: ['freediving','scuba','hybrid'].includes(row.category)
      ? (row.custom_title || '').replace(/1\s*(?:OP|DP)(?:\s*사용)?\s*$/i, '1 DP')
      : row.custom_title || '',
    isSpecial: Boolean(row.is_special),
    isWaitlist: Boolean(row.is_waitlist),
    lessonTime: row.lesson_time?.slice(0,5),
    slotId: row.slot_id || 'slot-1',
    venueId: row.venue_id || 'suwon',
    peopleCount: row.people_count ?? 1,
    opSpent: row.op_spent ?? 0,
    status: row.lesson_result === 'no_show' ? 'no_show' : row.status || 'pending',
    consultRequired: Boolean(row.consult_required)
  };
}

export function mapTrainingRow(row) {
  return {
    id: row.id,
    date: row.training_date,
    timeLabel: row.time_label,
    venueId: row.venue_id || 'suwon',
    title: row.title,
    unlimited: Boolean(row.unlimited),
    capacity: row.capacity,
    enrolled: row.enrolled ?? 0,
    participants: Array.isArray(row.participants) ? row.participants : [],
    isOpen: Boolean(row.is_open)
  };
}

export function mapTourRow(row) {
  return {
    id: row.id,
    title: row.title,
    version: row.updated_at,
    period: row.period,
    hasPhoto: Boolean(row.has_photo),
    recruitmentNotice: row.recruitment_notice,
    depositLabel: row.deposit_label,
    totalFeeLabel: row.total_fee_label,
    description: row.description || '',
    status: row.status || 'published',
    isOpen: row.is_open !== false,
    unlimited: Boolean(row.unlimited),
    capacity: row.capacity,
    enrolled: row.enrolled ?? 0
  };
}

export function mapConsultationRow(row) {
  return {
    id: row.id,
    authUserId: row.auth_user_id,
    date: row.inquiry_date,
    category: row.category || 'course',
    courseName: row.course_name || '',
    analogText: row.analog_text,
    isGuest: Boolean(row.is_guest),
    userEmail: row.user_email || null,
    status: row.status || 'pending',
    adminReply: row.admin_reply || ''
  };
}

export function mapChargeRequestRow(row, fallbackTime = '') {
  return {
    id: row.id,
    memberId: row.member_id,
    authUserId: row.auth_user_id,
    chargeType: row.charge_type,
    memberName: row.member_name || '',
    memberEmail: row.member_email || '',
    count: row.count ?? 1,
    amount: row.amount ?? 50000,
    status: row.status || 'pending',
    createdAt: row.created_at
      ? new Date(row.created_at).toLocaleTimeString('ko-KR', {
          hour: '2-digit',
          minute: '2-digit'
        })
      : fallbackTime
  };
}

async function fetchRows(table, order, owner, columns = '*') {
  const all = [];
  const size = 500;
  for (;;) {
    let query = supabase.from(table).select(columns).order(order, {ascending:false});
    if (table !== 'training_hosts') query = query.order('id');
    if (owner) query = query.eq('auth_user_id', owner);
    const {data,error} = await query.range(all.length, all.length + size - 1);
    if (error) throw error;
    all.push(...data);
    if (data.length < size) return all;
  }
}

// --- members ---
export async function ensureMemberCloud(user) {
  const { error } = await supabase.from('members').upsert({
    auth_user_id: user.id,
    provider: user.app_metadata?.provider==='email' ? 'email' : 'google',
    email: user.email,
    name: user.user_metadata?.full_name || user.email?.split('@')[0] || '회원'
  }, { onConflict: 'auth_user_id', ignoreDuplicates: true });
  if (error) throw error;
}

export async function saveNicknameCloud(user, nickname) {
  const { data, error } = await supabase.from('members').update({ nickname, name: nickname })
    .eq('auth_user_id', user.id).select().single();
  if (error) throw error;
  return mapMemberRow(data);
}

export async function setGradeCloud(id, grade) {
  const { data, error } = await supabase.rpc('o51_set_grade', { p_id: id, p_grade: grade });
  if (error) throw error;
  return mapMemberRow(data);
}

export async function fetchMembersCloud(authUser) {
  if (!canSyncCloud(authUser)) throw new Error('로그인 및 서버 연결을 확인해 주세요.');
  const data = await fetchRows('members', 'created_at');
  return (data || []).map(mapMemberRow);
}

// --- bookings ---
export async function fetchBookingsCloud(authUser) {
  if (!canSyncCloud(authUser)) throw new Error('로그인 및 서버 연결을 확인해 주세요.');
  const data = await fetchRows('bookings', 'created_at');
  return (data || []).map(mapBookingRow);
}

export async function insertBookingCloud(booking, authUser) {
  if (!canSyncCloud(authUser)) throw new Error('로그인 및 서버 연결을 확인해 주세요.');
  const { data, error } = await supabase
    .from('bookings')
    .insert({
      member_id: booking.memberId || null,
      auth_user_id: authUser.id,
      training_id: booking.trainingId || null,
      tour_id: booking.tourId || null,
      booking_date: booking.date,
      applicant_name: booking.applicantName || '',
      category: booking.category,
      custom_title: booking.customTitle || '',
      is_special: Boolean(booking.isSpecial),
      is_waitlist: Boolean(booking.isWaitlist),
      slot_id: booking.slotId || 'slot-1',
      venue_id: booking.venueId || 'suwon',
      people_count: Math.max(1, Number(booking.peopleCount) || 1),
      op_spent: Math.max(0, Number(booking.opSpent) || 0),
      status: booking.status || 'pending',
      consult_required: Boolean(booking.consultRequired)
    })
    .select()
    .single();

  if (error) throw error;
  return mapBookingRow(data);
}

export async function updateBookingCloud(bookingId, patch) {
  if (!isSupabaseConfigured || !supabase || !bookingId) throw new Error('로그인 및 서버 연결을 확인해 주세요.');
  const dbPatch = {};
  if (patch.lessonTime) dbPatch.lesson_time = patch.lessonTime;
  if (patch.status !== undefined) dbPatch.status = patch.status;
  if (patch.date !== undefined) dbPatch.booking_date = patch.date;
  if (patch.opSpent !== undefined) dbPatch.op_spent = patch.opSpent;

  const { data, error } = await supabase
    .from('bookings')
    .update(dbPatch)
    .eq('id', bookingId)
    .select()
    .single();

  if (error) throw error;
  return mapBookingRow(data);
}

export async function deleteBookingCloud(bookingId) {
  if (!isSupabaseConfigured || !supabase || !bookingId) throw new Error('로그인 및 서버 연결을 확인해 주세요.');
  const { error } = await supabase.from('bookings').delete().eq('id', bookingId).select('id').single();
  if (error) throw error;
  return true;
}

// --- trainings ---
export async function fetchTrainingsCloud(admin = false) {
  if (!isSupabaseConfigured || !supabase) throw new Error('로그인 및 서버 연결을 확인해 주세요.');
  const [data, hosts] = await Promise.all([
    fetchRows('trainings', 'training_date'),
    admin ? fetchRows('training_hosts', 'training_id') : []
  ]);
  const byTraining = new Map(hosts.map(host => [host.training_id,host]));
  return data.map(row => ({...mapTrainingRow(row),host:byTraining.get(row.id)}));
}

export async function insertTrainingCloud(tr, authUser) {
  if (!canSyncCloud(authUser)) throw new Error('로그인 및 서버 연결을 확인해 주세요.');
  const { data, error } = await supabase
    .from('trainings')
    .insert({
      training_date: tr.date,
      time_label: tr.timeLabel,
      venue_id: tr.venueId || 'suwon',
      title: tr.title,
      unlimited: Boolean(tr.unlimited),
      capacity: tr.unlimited ? null : Math.max(1, Number(tr.capacity) || 1),
      enrolled: Math.max(0, Number(tr.enrolled) || 0),
      participants: tr.participants || [],
      is_open: tr.isOpen !== false
    })
    .select()
    .single();

  if (error) throw error;
  return mapTrainingRow(data);
}

export async function updateTrainingCloud(trainingId, patch) {
  if (!isSupabaseConfigured || !supabase || !trainingId) throw new Error('로그인 및 서버 연결을 확인해 주세요.');
  const dbPatch = {};
  if (patch.title !== undefined) dbPatch.title = patch.title;
  if (patch.date !== undefined) dbPatch.training_date = patch.date;
  if (patch.timeLabel !== undefined) dbPatch.time_label = patch.timeLabel;
  if (patch.venueId !== undefined) dbPatch.venue_id = patch.venueId;
  if (patch.unlimited !== undefined) dbPatch.unlimited = patch.unlimited;
  if (patch.capacity !== undefined) dbPatch.capacity = patch.capacity;
  if (patch.enrolled !== undefined) dbPatch.enrolled = patch.enrolled;
  if (patch.participants !== undefined) dbPatch.participants = patch.participants;
  if (patch.isOpen !== undefined) dbPatch.is_open = patch.isOpen;

  const { data, error } = await supabase
    .from('trainings')
    .update(dbPatch)
    .eq('id', trainingId)
    .select()
    .single();

  if (error) throw error;
  return mapTrainingRow(data);
}

export async function deleteTrainingCloud(trainingId) {
  if (!isSupabaseConfigured || !supabase || !trainingId) throw new Error('로그인 및 서버 연결을 확인해 주세요.');
  const { error } = await supabase.from('trainings').delete().eq('id', trainingId).select('id').single();
  if (error) throw error;
  return true;
}

// --- tours ---
const tourFields = 'id,title,updated_at,period,recruitment_notice,deposit_label,total_fee_label,description,status,unlimited,capacity,enrolled,has_photo,is_open';
export async function fetchTourPhoto(id) {
  const {data,error} = await supabase.from('tours').select('photo_webp').eq('id',id).single();
  if (error) throw error;
  return data.photo_webp;
}

export async function fetchToursCloud() {
  if (!isSupabaseConfigured || !supabase) throw new Error('로그인 및 서버 연결을 확인해 주세요.');
  const data = await fetchRows('tours', 'created_at', null, tourFields);
  return (data || []).map(mapTourRow);
}

export async function insertTourCloud(tour, authUser) {
  if (!canSyncCloud(authUser)) throw new Error('로그인 및 서버 연결을 확인해 주세요.');
  const { data, error } = await supabase
    .from('tours')
    .insert({
      title: tour.title,
      period: tour.period,
      photo_webp: tour.photo ?? null,
      recruitment_notice: tour.recruitmentNotice,
      deposit_label: tour.depositLabel,
      total_fee_label: tour.totalFeeLabel,
      description: tour.description || '',
      status: tour.status || 'published',
      unlimited: Boolean(tour.unlimited),
      capacity: tour.unlimited ? null : Math.max(1, Number(tour.capacity) || 1),
      enrolled: Math.max(0, Number(tour.enrolled) || 0)
    })
    .select(tourFields)
    .single();

  if (error) throw error;
  return mapTourRow(data);
}

export async function updateTourCloud(tourId, patch) {
  if (!isSupabaseConfigured || !supabase || !tourId) throw new Error('로그인 및 서버 연결을 확인해 주세요.');
  const dbPatch = {};
  if (patch.title !== undefined) dbPatch.title = patch.title;
  if (patch.isOpen !== undefined) dbPatch.is_open = patch.isOpen;
  dbPatch.recruitment_notice = patch.recruitmentNotice;
  dbPatch.deposit_label = patch.depositLabel;
  dbPatch.total_fee_label = patch.totalFeeLabel;
  if (patch.photo !== undefined) dbPatch.photo_webp = patch.photo;
  if (patch.period !== undefined) dbPatch.period = patch.period;
  if (patch.description !== undefined) dbPatch.description = patch.description;
  if (patch.status !== undefined) dbPatch.status = patch.status;
  if (patch.unlimited !== undefined) dbPatch.unlimited = patch.unlimited;
  if (patch.capacity !== undefined) dbPatch.capacity = patch.capacity;
  if (patch.enrolled !== undefined) dbPatch.enrolled = patch.enrolled;

  const { data, error } = await supabase
    .from('tours')
    .update(dbPatch)
    .eq('id', tourId)
    .eq('updated_at', patch.version)
    .select(tourFields)
    .single();

  if (error) throw error;
  return mapTourRow(data);
}

export async function deleteTourCloud(tourId) {
  if (!isSupabaseConfigured || !supabase || !tourId) throw new Error('로그인 및 서버 연결을 확인해 주세요.');
  const { error } = await supabase.from('tours').delete().eq('id', tourId).select('id').single();
  if (error) throw error;
  return true;
}

// --- consultations ---
export async function fetchConsultationsCloud(authUser) {
  if (!canSyncCloud(authUser)) throw new Error('로그인 및 서버 연결을 확인해 주세요.');
  const data = await fetchRows('consultations', 'created_at');
  return (data || []).map(mapConsultationRow);
}

export async function insertConsultationCloud(cns, authUser) {
  if (!isSupabaseConfigured || !supabase) throw new Error('로그인 및 서버 연결을 확인해 주세요.');
  const request = supabase
    .from('consultations')
    .insert({
      auth_user_id: authUser?.id || null,
      user_email: authUser?.email || null,
      inquiry_date: cns.date,
      category: cns.category || 'course',
      course_name: cns.courseName || '',
      analog_text: cns.analogText,
      is_guest: Boolean(cns.isGuest),
      status: 'pending',
      admin_reply: ''
    });
  if (!authUser) {
    const { error } = await request;
    if (error) throw error;
    return null;
  }
  const { data, error } = await request.select().single();

  if (error) throw error;
  return mapConsultationRow(data);
}

export async function updateConsultationCloud(consultId, patch) {
  if (!isSupabaseConfigured || !supabase || !consultId) throw new Error('로그인 및 서버 연결을 확인해 주세요.');
  const dbPatch = {};
  if (patch.adminReply !== undefined) dbPatch.admin_reply = patch.adminReply;
  if (patch.status !== undefined) dbPatch.status = patch.status;

  const { data, error } = await supabase
    .from('consultations')
    .update(dbPatch)
    .eq('id', consultId)
    .select()
    .single();

  if (error) throw error;
  return mapConsultationRow(data);
}

export async function deleteConsultationCloud(consultId) {
  if (!isSupabaseConfigured || !supabase || !consultId) throw new Error('로그인 및 서버 연결을 확인해 주세요.');
  const { error } = await supabase.from('consultations').delete().eq('id', consultId).select('id').single();
  if (error) throw error;
  return true;
}

// --- charge_requests ---
export async function fetchChargeRequestsCloud(authUser) {
  if (!canSyncCloud(authUser)) throw new Error('로그인 및 서버 연결을 확인해 주세요.');
  const data = await fetchRows('charge_requests', 'created_at');
  return (data || []).map((row) => mapChargeRequestRow(row));
}

export async function insertChargeRequestCloud(req, authUser) {
  if (!canSyncCloud(authUser)) throw new Error('로그인 및 서버 연결을 확인해 주세요.');
  const { data, error } = await supabase
    .from('charge_requests')
    .insert({
      auth_user_id: authUser.id,
      member_id: req.memberId || null,
      member_name: req.memberName || '',
      member_email: req.memberEmail || authUser.email || null,
      charge_type: req.chargeType,
      count: req.count,
      amount: Math.max(0, Number(req.amount) || 0),
      status: 'pending'
    })
    .select()
    .single();

  if (error) throw error;
  return mapChargeRequestRow(data, req.createdAt);
}

export async function updateChargeRequestCloud(requestId, patch) {
  if (!isSupabaseConfigured || !supabase || !requestId) throw new Error('로그인 및 서버 연결을 확인해 주세요.');
  const dbPatch = {};
  if (patch.status !== undefined) dbPatch.status = patch.status;

  const { data, error } = await supabase
    .from('charge_requests')
    .update(dbPatch)
    .eq('id', requestId)
    .select()
    .single();

  if (error) throw error;
  return mapChargeRequestRow(data);
}

// --- dive_logs ---
export async function fetchDiveLogsCloud(authUser) {
  if (!canSyncCloud(authUser)) throw new Error('로그인 및 서버 연결을 확인해 주세요.');
  const data = await fetchRows('dive_logs', 'log_date', authUser.id);

  const freediving = [];
  const scuba = [];
  for (const row of data || []) {
    if (row.log_type === 'freediving') {
      freediving.push({
        id: row.id,
        date: row.log_date,
        site: row.site || '',
        statKey: row.stat_key,
        statValue: Number(row.stat_value),
        record: row.record_label || '',
        note: row.note || ''
      });
    } else if (row.log_type === 'scuba') {
      scuba.push({
        id: row.id,
        date: row.log_date,
        site: row.site || '',
        depth: row.depth || '-',
        time: row.dive_time || '-',
        tank: row.tank || '-',
        note: row.note || ''
      });
    }
  }
  return { freediving, scuba };
}

export async function insertDiveLogCloud(entry, authUser) {
  if (!canSyncCloud(authUser)) throw new Error('로그인 및 서버 연결을 확인해 주세요.');
  const { data, error } = await supabase
    .from('dive_logs')
    .insert({
      auth_user_id: authUser.id,
      log_type: entry.logType,
      log_date: entry.date,
      site: entry.site || '',
      record_label: entry.record || null,
      stat_key: entry.statKey || null,
      stat_value: entry.statValue ?? null,
      depth: entry.depth || null,
      dive_time: entry.time || null,
      tank: entry.tank || null,
      note: entry.note || ''
    })
    .select()
    .single();

  if (error) throw error;
  return data;
}

// --- 원자적 RPC 래퍼 ---
export async function joinTrainingAtomicCloud(trainingId, participantName, customTitle) {
  if (!isSupabaseConfigured || !supabase) throw new Error('로그인 및 서버 연결을 확인해 주세요.');
  const { data, error } = await supabase.rpc('join_training_atomic', {
    p_training_id: trainingId,
    p_participant_name: participantName,
    p_custom_title: customTitle || null
  });
  if (error) throw error;
  return {
    member: data?.member ? mapMemberRow(data.member) : null,
    training: data?.training ? mapTrainingRow(data.training) : null,
    booking: data?.booking ? mapBookingRow(data.booking) : null
  };
}

export async function cancelTrainingAtomicCloud(trainingId, participantName) {
  if (!isSupabaseConfigured || !supabase) throw new Error('로그인 및 서버 연결을 확인해 주세요.');
  const { data, error } = await supabase.rpc('cancel_training_atomic', {
    p_training_id: trainingId,
    p_participant_name: participantName || null
  });
  if (error) throw error;
  return { training: mapTrainingRow(data.training), member: mapMemberRow(data.member), refundedSp: data.refunded_sp };
}

export async function moveLessonCloud(id, day, slot) {
  const {data,error} = await supabase.rpc('o51_move_lesson',{p_id:id,p_day:day,p_slot:slot});
  if (error) throw error;
  return {member:mapMemberRow(data.member), booking:mapBookingRow(data.booking)};
}

export async function finishLessonCloud(id, result) {
  const {data,error} = await supabase.rpc('o51_finish_lesson',{p_id:id,p_result:result});
  if (error) throw error;
  return mapBookingRow(data);
}

export async function endCourseCloud(id, date) {
  const {data,error} = await supabase.rpc('o51_end_course',{p_id:id,p_end:date});
  if (error) throw error;
  return mapMemberRow(data);
}

export async function adjustMemberPassesAtomicCloud(memberId, deltaOp, deltaSp, courseNote = null) {
  if (!isSupabaseConfigured || !supabase) throw new Error('로그인 및 서버 연결을 확인해 주세요.');
  const { data, error } = await supabase.rpc('adjust_member_passes_atomic', {
    p_member_id: memberId,
    p_delta_op: deltaOp,
    p_delta_sp: deltaSp,
    p_course_note: courseNote
  });
  if (error) throw error;
  return data ? mapMemberRow(data) : null;
}

export async function approveChargeRequestAtomicCloud(requestId) {
  if (!isSupabaseConfigured || !supabase) throw new Error('로그인 및 서버 연결을 확인해 주세요.');
  const { data, error } = await supabase.rpc('approve_charge_request_atomic', {
    p_request_id: requestId
  });
  if (error) throw error;
  return {
    chargeRequest: data?.charge_request ? mapChargeRequestRow(data.charge_request) : null,
    member: data?.member ? mapMemberRow(data.member) : null
  };
}

export async function requestLessonBookingAtomicCloud({
  bookingDate,
  applicantName,
  customTitle,
  slotId = 'slot-1',
  venueId = 'suwon',
  peopleCount = 1,
  consultRequired = false
}) {
  if (!isSupabaseConfigured || !supabase) throw new Error('로그인 및 서버 연결을 확인해 주세요.');
  const { data, error } = await supabase.rpc('request_lesson_booking_atomic', {
    p_booking_date: bookingDate,
    p_applicant_name: applicantName,
    p_custom_title: customTitle,
    p_slot_id: slotId,
    p_venue_id: venueId,
    p_people_count: peopleCount,
    p_consult_required: consultRequired
  });
  if (error) throw error;
  return {
    member: data?.member ? mapMemberRow(data.member) : null,
    booking: data?.booking ? mapBookingRow(data.booking) : null
  };
}

export async function cancelPendingLessonAtomicCloud(bookingId) {
  if (!isSupabaseConfigured || !supabase) throw new Error('로그인 및 서버 연결을 확인해 주세요.');
  const { data, error } = await supabase.rpc('cancel_pending_lesson_atomic', {
    p_booking_id: bookingId
  });
  if (error) throw error;
  return {
    deletedBookingId: data?.deleted_booking_id || bookingId,
    refundedOp: data?.refunded_op ?? 0,
    member: data?.member ? mapMemberRow(data.member) : null
  };
}

export async function applyLessonRuleAtomicCloud(bookingId, modeType, changeDate = null) {
  if (!isSupabaseConfigured || !supabase) throw new Error('로그인 및 서버 연결을 확인해 주세요.');
  const { data, error } = await supabase.rpc('apply_lesson_rule_atomic', {
    p_booking_id: bookingId,
    p_mode_type: modeType,
    p_change_date: changeDate
  });
  if (error) throw error;
  return {
    member: data?.member ? mapMemberRow(data.member) : null,
    booking: data?.booking ? mapBookingRow(data.booking) : null,
    usedSp: data?.used_sp ?? 0,
    usedOp: data?.used_op ?? 0
  };
}

// Re-fetch under the current RLS policy instead of merging raw change payloads.
export function subscribeOcean51Realtime(user, refresh) {
  const channel = supabase.channel('ocean51-sync-' + user.id);
  for (const table of ['members','bookings','trainings','tours','consultations','charge_requests']) {
    channel.on('postgres_changes', { event: '*', schema: 'public', table }, refresh);
  }
  channel.subscribe();
  return () => { supabase.removeChannel(channel); };
}
