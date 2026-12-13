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
    customTitle: row.custom_title || '',
    isSpecial: Boolean(row.is_special),
    isWaitlist: Boolean(row.is_waitlist),
    slotId: row.slot_id || 'slot-1',
    venueId: row.venue_id || 'suwon',
    peopleCount: row.people_count ?? 1,
    opSpent: row.op_spent ?? 0,
    status: row.status || 'pending',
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
    period: row.period,
    description: row.description || '',
    status: row.status || 'published',
    unlimited: Boolean(row.unlimited),
    capacity: row.capacity,
    enrolled: row.enrolled ?? 0
  };
}

export function mapConsultationRow(row) {
  return {
    id: row.id,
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

// --- members ---
export async function upsertMemberCloud(member, authUser) {
  if (!canSyncCloud(authUser)) return null;
  const payload = {
    auth_user_id: authUser.id,
    email: authUser.email || member.email || null,
    name: member.name || '',
    nickname: member.nickname || '',
    provider: member.provider || 'google',
    ocean_pass: Math.max(0, Number(member.oceanPass) || 0),
    service_pass: Math.max(0, Number(member.servicePass) || 0),
    granted_courses: member.grantedCourses || []
  };

  const { data, error } = await supabase
    .from('members')
    .upsert(payload, { onConflict: 'auth_user_id' })
    .select()
    .single();

  if (error) {
    console.error('[ocean51Cloud] upsertMemberCloud:', error.message);
    return null;
  }
  return mapMemberRow(data);
}

export async function fetchMembersCloud(authUser) {
  if (!canSyncCloud(authUser)) return null;
  const { data, error } = await supabase
    .from('members')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    console.error('[ocean51Cloud] fetchMembersCloud:', error.message);
    return null;
  }
  return (data || []).map(mapMemberRow);
}

// --- bookings ---
export async function fetchBookingsCloud(authUser) {
  if (!canSyncCloud(authUser)) return null;
  const { data, error } = await supabase
    .from('bookings')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    console.error('[ocean51Cloud] fetchBookingsCloud:', error.message);
    return null;
  }
  return (data || []).map(mapBookingRow);
}

export async function insertBookingCloud(booking, authUser) {
  if (!canSyncCloud(authUser)) return null;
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

  if (error) {
    console.error('[ocean51Cloud] insertBookingCloud:', error.message);
    return null;
  }
  return mapBookingRow(data);
}

export async function updateBookingCloud(bookingId, patch) {
  if (!isSupabaseConfigured || !supabase || !bookingId) return null;
  const dbPatch = {};
  if (patch.status !== undefined) dbPatch.status = patch.status;
  if (patch.date !== undefined) dbPatch.booking_date = patch.date;
  if (patch.opSpent !== undefined) dbPatch.op_spent = patch.opSpent;

  const { data, error } = await supabase
    .from('bookings')
    .update(dbPatch)
    .eq('id', bookingId)
    .select()
    .single();

  if (error) {
    console.error('[ocean51Cloud] updateBookingCloud:', error.message);
    return null;
  }
  return mapBookingRow(data);
}

export async function deleteBookingCloud(bookingId) {
  if (!isSupabaseConfigured || !supabase || !bookingId) return false;
  const { error } = await supabase.from('bookings').delete().eq('id', bookingId);
  if (error) {
    console.error('[ocean51Cloud] deleteBookingCloud:', error.message);
    return false;
  }
  return true;
}

// --- trainings ---
export async function fetchTrainingsCloud() {
  if (!isSupabaseConfigured || !supabase) return null;
  const { data, error } = await supabase
    .from('trainings')
    .select('*')
    .order('training_date', { ascending: false });

  if (error) {
    console.error('[ocean51Cloud] fetchTrainingsCloud:', error.message);
    return null;
  }
  return (data || []).map(mapTrainingRow);
}

export async function insertTrainingCloud(tr, authUser) {
  if (!canSyncCloud(authUser)) return null;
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

  if (error) {
    console.error('[ocean51Cloud] insertTrainingCloud:', error.message);
    return null;
  }
  return mapTrainingRow(data);
}

export async function updateTrainingCloud(trainingId, patch) {
  if (!isSupabaseConfigured || !supabase || !trainingId) return null;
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

  if (error) {
    console.error('[ocean51Cloud] updateTrainingCloud:', error.message);
    return null;
  }
  return mapTrainingRow(data);
}

export async function deleteTrainingCloud(trainingId) {
  if (!isSupabaseConfigured || !supabase || !trainingId) return false;
  const { error } = await supabase.from('trainings').delete().eq('id', trainingId);
  if (error) {
    console.error('[ocean51Cloud] deleteTrainingCloud:', error.message);
    return false;
  }
  return true;
}

// --- tours ---
export async function fetchToursCloud() {
  if (!isSupabaseConfigured || !supabase) return null;
  const { data, error } = await supabase
    .from('tours')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    console.error('[ocean51Cloud] fetchToursCloud:', error.message);
    return null;
  }
  return (data || []).map(mapTourRow);
}

export async function insertTourCloud(tour, authUser) {
  if (!canSyncCloud(authUser)) return null;
  const { data, error } = await supabase
    .from('tours')
    .insert({
      title: tour.title,
      period: tour.period,
      description: tour.description || '',
      status: tour.status || 'published',
      unlimited: Boolean(tour.unlimited),
      capacity: tour.unlimited ? null : Math.max(1, Number(tour.capacity) || 1),
      enrolled: Math.max(0, Number(tour.enrolled) || 0)
    })
    .select()
    .single();

  if (error) {
    console.error('[ocean51Cloud] insertTourCloud:', error.message);
    return null;
  }
  return mapTourRow(data);
}

export async function updateTourCloud(tourId, patch) {
  if (!isSupabaseConfigured || !supabase || !tourId) return null;
  const dbPatch = {};
  if (patch.title !== undefined) dbPatch.title = patch.title;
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
    .select()
    .single();

  if (error) {
    console.error('[ocean51Cloud] updateTourCloud:', error.message);
    return null;
  }
  return mapTourRow(data);
}

export async function deleteTourCloud(tourId) {
  if (!isSupabaseConfigured || !supabase || !tourId) return false;
  const { error } = await supabase.from('tours').delete().eq('id', tourId);
  if (error) {
    console.error('[ocean51Cloud] deleteTourCloud:', error.message);
    return false;
  }
  return true;
}

// --- consultations ---
export async function fetchConsultationsCloud(authUser) {
  if (!canSyncCloud(authUser)) return null;
  const { data, error } = await supabase
    .from('consultations')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    console.error('[ocean51Cloud] fetchConsultationsCloud:', error.message);
    return null;
  }
  return (data || []).map(mapConsultationRow);
}

export async function insertConsultationCloud(cns, authUser) {
  if (!isSupabaseConfigured || !supabase) return null;
  const { data, error } = await supabase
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
    })
    .select()
    .single();

  if (error) {
    console.error('[ocean51Cloud] insertConsultationCloud:', error.message);
    return null;
  }
  return mapConsultationRow(data);
}

export async function updateConsultationCloud(consultId, patch) {
  if (!isSupabaseConfigured || !supabase || !consultId) return null;
  const dbPatch = {};
  if (patch.adminReply !== undefined) dbPatch.admin_reply = patch.adminReply;
  if (patch.status !== undefined) dbPatch.status = patch.status;

  const { data, error } = await supabase
    .from('consultations')
    .update(dbPatch)
    .eq('id', consultId)
    .select()
    .single();

  if (error) {
    console.error('[ocean51Cloud] updateConsultationCloud:', error.message);
    return null;
  }
  return mapConsultationRow(data);
}

export async function deleteConsultationCloud(consultId) {
  if (!isSupabaseConfigured || !supabase || !consultId) return false;
  const { error } = await supabase.from('consultations').delete().eq('id', consultId);
  if (error) {
    console.error('[ocean51Cloud] deleteConsultationCloud:', error.message);
    return false;
  }
  return true;
}

// --- charge_requests ---
export async function fetchChargeRequestsCloud(authUser) {
  if (!canSyncCloud(authUser)) return null;
  const { data, error } = await supabase
    .from('charge_requests')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    console.error('[ocean51Cloud] fetchChargeRequestsCloud:', error.message);
    return null;
  }
  return (data || []).map((row) => mapChargeRequestRow(row));
}

export async function insertChargeRequestCloud(req, authUser) {
  if (!canSyncCloud(authUser)) return null;
  const { data, error } = await supabase
    .from('charge_requests')
    .insert({
      auth_user_id: authUser.id,
      member_id: req.memberId || null,
      member_name: req.memberName || '',
      member_email: req.memberEmail || authUser.email || null,
      count: Math.max(1, Number(req.count) || 1),
      amount: Math.max(0, Number(req.amount) || 0),
      status: 'pending'
    })
    .select()
    .single();

  if (error) {
    console.error('[ocean51Cloud] insertChargeRequestCloud:', error.message);
    return null;
  }
  return mapChargeRequestRow(data, req.createdAt);
}

export async function updateChargeRequestCloud(requestId, patch) {
  if (!isSupabaseConfigured || !supabase || !requestId) return null;
  const dbPatch = {};
  if (patch.status !== undefined) dbPatch.status = patch.status;

  const { data, error } = await supabase
    .from('charge_requests')
    .update(dbPatch)
    .eq('id', requestId)
    .select()
    .single();

  if (error) {
    console.error('[ocean51Cloud] updateChargeRequestCloud:', error.message);
    return null;
  }
  return mapChargeRequestRow(data);
}

// --- dive_logs ---
export async function fetchDiveLogsCloud(authUser) {
  if (!canSyncCloud(authUser)) return null;
  const { data, error } = await supabase
    .from('dive_logs')
    .select('*')
    .order('log_date', { ascending: false });

  if (error) {
    console.error('[ocean51Cloud] fetchDiveLogsCloud:', error.message);
    return null;
  }

  const freediving = [];
  const scuba = [];
  for (const row of data || []) {
    if (row.log_type === 'freediving') {
      freediving.push({
        id: row.id,
        date: row.log_date,
        site: row.site || '',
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
  if (!canSyncCloud(authUser)) return null;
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

  if (error) {
    console.error('[ocean51Cloud] insertDiveLogCloud:', error.message);
    return null;
  }
  return data;
}

// --- 원자적 RPC 래퍼 ---
export async function joinTrainingAtomicCloud(trainingId, participantName, customTitle) {
  if (!isSupabaseConfigured || !supabase) return null;
  const { data, error } = await supabase.rpc('join_training_atomic', {
    p_training_id: trainingId,
    p_participant_name: participantName,
    p_custom_title: customTitle || null
  });
  if (error) throw error;
  return {
    training: data?.training ? mapTrainingRow(data.training) : null,
    booking: data?.booking ? mapBookingRow(data.booking) : null
  };
}

export async function cancelTrainingAtomicCloud(trainingId, participantName) {
  if (!isSupabaseConfigured || !supabase) return null;
  const { data, error } = await supabase.rpc('cancel_training_atomic', {
    p_training_id: trainingId,
    p_participant_name: participantName || null
  });
  if (error) throw error;
  return data?.training ? mapTrainingRow(data.training) : null;
}

export async function adjustMemberPassesAtomicCloud(memberId, deltaOp, deltaSp, courseNote = null) {
  if (!isSupabaseConfigured || !supabase) return null;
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
  if (!isSupabaseConfigured || !supabase) return null;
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
  if (!isSupabaseConfigured || !supabase) return null;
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
  if (!isSupabaseConfigured || !supabase) return null;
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
  if (!isSupabaseConfigured || !supabase) return null;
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

// --- Realtime 구독 ---
export function subscribeOcean51Realtime({
  authUser,
  onMemberChange,
  onBookingChange,
  onTrainingChange,
  onTourChange,
  onConsultationChange,
  onChargeRequestChange
}) {
  if (!canSyncCloud(authUser)) {
    return () => {};
  }

  const channel = supabase
    .channel(`ocean51-sync-${authUser.id}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'members' },
      (payload) => onMemberChange?.(payload)
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'bookings' },
      (payload) => onBookingChange?.(payload)
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'trainings' },
      (payload) => onTrainingChange?.(payload)
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'tours' },
      (payload) => onTourChange?.(payload)
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'consultations' },
      (payload) => onConsultationChange?.(payload)
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'charge_requests' },
      (payload) => onChargeRequestChange?.(payload)
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}