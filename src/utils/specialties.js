// Keep the original five keys so saved progress survives catalog updates.
const catalog = [
  ['sp-1', '엔리치드 에어 (나이트록스) 다이버', 'Enriched Air Diver (Nitrox)'],
  ['sp-2', '딥 다이버', 'Deep Diver'],
  ['sp-3', '픽 퍼포먼스 보얀시 (정밀 중성부력)', 'Peak Performance Buoyancy'],
  ['sp-4', '드라이슈트 다이버', 'Dry Suit Diver'],
  ['sp-5', '난파선 (렉) 다이버', 'Wreck Diver'],
  ['photo', '디지털 언더워터 포토그래퍼', 'Digital Underwater Photographer'],
  ['video', '언더워터 비디오그래퍼', 'Underwater Videographer'],
  ['navigation', '언더워터 내비게이터', 'Underwater Navigator'],
  ['drift', '드리프트', 'Drift Diver'],
  ['boat', '보트', 'Boat Diver'],
  ['search', '써치 앤 리커버리', 'Search and Recovery Diver'],
  ['self-reliant', '셀프-릴라이언트', 'Self-Reliant Diver'],
  ['dpv', '다이버 프로펄전 비클', 'Diver Propulsion Vehicle'],
  ['sidemount', '사이드마운트 Rec', 'Recreational Sidemount Diver'],
  ['full-face', '풀 페이스 마스크', 'Full Face Mask Diver'],
  ['equipment', '이큅먼트 스페셜리스트', 'Equipment Specialist'],
  ['debris', '다이브 어게인스트 데브리스', 'Dive Against Debris'],
  ['coral', '코럴 리프 컨서베이션', 'Coral Reef Conservation'],
  ['sharks-rays', 'AWARE 상어 및 가오리 보전', 'AWARE Shark & Ray Conservation'],
  ['aware', 'AWARE', 'Project AWARE Specialist'],
  ['oxygen', '이머전시 옥시즌 프로바이더', 'Emergency Oxygen Provider'],
  ['buoy', '표면 마커 부이', 'Surface Marker Buoy Diver'],
  ['twinset', '트윈셋', 'Twinset Diver'],
  ['zen', '젠', 'Zen Diver'],
  ['gopro', 'GoPro 디스팅티브', 'GoPro Distinctive Specialty'],
  ['zombie', '좀비 아포칼립스 디스팅티브', 'Zombie Apocalypse Distinctive Specialty']
];

export function restoreSpecialties(saved) {
  const completed = new Set(Array.isArray(saved) ? saved.filter(row => row?.cleared === true).map(row => row.id) : []);
  return catalog.map(([id, koName, enName]) => ({id, koName, enName, cleared: completed.has(id)}));
}
