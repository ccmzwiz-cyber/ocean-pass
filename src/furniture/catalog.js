// 가구 수출 카탈로그 원본 데이터. 고친 뒤 `node scripts/render-furniture.mjs`를 실행한다.
// - 언어를 늘릴 때는 각 문구 객체에 en, id 값을 추가하고 languages에 등록한다.
// - 확인되지 않은 규격·재질은 비워 둔다. 화면에는 "견적 상담 시 안내"로 표시된다. 추정값을 넣지 않는다.
// - 이 저장소는 공개돼 있다. 원가·가격·거래처 정보를 여기에 적지 않는다.
export const languages = ['ko']

export const finishes = {
  bg: {ko:'블랙 골드', group:'black'},
  ws: {ko:'화이트 실버', group:'white'},
  wb: {ko:'화이트 실버, 블랙 누빔', group:'white'},
  wg: {ko:'화이트 골드', group:'white'},
  wh: {ko:'화이트', group:'white'},
  cg: {ko:'크림 골드', group:'white'},
  rg: {ko:'레드 골드', group:'brown'},
  ab: {ko:'앤티크 브라운', group:'brown'},
  br: {ko:'브라운 골드', group:'brown'},
  mh: {ko:'마호가니 브라운', group:'brown'}
}

export const groups = {black:{ko:'블랙'}, white:{ko:'화이트'}, brown:{ko:'브라운'}}

// 모델 번호는 분류 기호 + 4자리다. B 침대, T 테이블, C 콘솔, CH 의자·소파, D 서랍장·협탁, M 거울.
// 한 번 붙인 번호는 바꾸거나 다른 모델에 다시 쓰지 않는다. 바이어의 견적서에 남는다.
// photos의 숫자는 사진 수이고, 첫 마감의 첫 사진이 대표 사진이다.
export const beds = [
  {id:'elizabeth', code:'B-0001', ko:'엘리자베스', en:'Elizabeth',
    about:{ko:'잎과 꽃을 새긴 머리 장식과 물결 모양 발판이 특징입니다. 단추로 누빈 등받이를 못 장식이 두릅니다.'},
    material:{ko:'마호가니 원목'}, size:'W1700 × D2100 × H1540 mm', mattress:'1500 × 2000 mm, 1800 × 2000 mm',
    photos:{bg:7, ws:4, mh:5, rg:1, wb:3}},
  {id:'tiara', code:'B-0002', ko:'티아라', en:'Tiara',
    about:{ko:'머리판 위로 둥근 아치가 떠 있는 형태입니다. 높은 등받이가 침실의 중심을 잡습니다.'},
    photos:{bg:7, cg:2, br:1, mh:3}},
  {id:'deluxe', code:'B-0003', ko:'디럭스', en:'Deluxe',
    about:{ko:'옆면까지 둥글게 감싸는 머리판과 높은 발판을 모두 누빔으로 마감했습니다.'},
    photos:{bg:5, mh:2}},
  {id:'deluxe-b', code:'B-0004', ko:'디럭스 B', en:'Deluxe B',
    about:{ko:'네 모서리에 조각 기둥을 세우고 둥근 머리판에 조개 장식을 올렸습니다. 발판에는 누빔을 넣었습니다.'},
    photos:{ws:1}},
  {id:'mountain', code:'B-0005', ko:'마운틴', en:'Mountain',
    about:{ko:'가운데가 산처럼 높이 솟은 등받이가 특징입니다. 발판이 낮아 등받이가 더 돋보입니다.'},
    photos:{bg:2, mh:1}},
  {id:'oval', code:'B-0006', ko:'오벌', en:'Oval',
    about:{ko:'나뭇결 무늬 판을 검은 틀과 금색 선으로 둘렀습니다. 머리판과 발판에 누빔을 쓰지 않았습니다.'},
    photos:{bg:6}},
  {id:'happy', code:'B-0007', ko:'해피', en:'Happy',
    about:{ko:'네 모서리에 돌려 깎은 기둥을 세운 침대입니다. 머리판과 발판의 윗선을 부드럽게 굴렸습니다.'},
    photos:{mh:1, ab:1}},
  {id:'catherine', code:'B-0008', ko:'캐서린', en:'Catherine',
    about:{ko:'머리판과 발판 가운데에 조개 장식을 올렸습니다. 테두리 전체를 조각해 가장 화려한 모델입니다.'},
    photos:{wg:5, br:5, mh:4}},
  {id:'josephine', code:'B-0009', ko:'조세핀', en:'Josephine',
    about:{ko:'세 칸으로 나눈 머리판에 원형 꽃 장식을 넣었습니다. 발판에도 늘어진 꽃줄 장식이 이어집니다.'},
    photos:{bg:4}},
  {id:'rosalind', code:'B-0010', ko:'로잘린', en:'Rosalind',
    about:{ko:'머리판 위에 꽃송이를 깊게 새겼습니다. 발판은 매트리스보다 낮아 앞이 트여 보입니다.'},
    photos:{mh:2}},
  {id:'charlotte', code:'B-0011', ko:'샬럿', en:'Charlotte',
    about:{ko:'조각 없이 곡선만으로 마무리한 단정한 모델입니다. 휘어진 다리와 곡선 앞판이 머리판의 선을 이어받습니다.'},
    photos:{mh:2}},
  {id:'grace', code:'B-0012', ko:'그레이스', en:'Grace',
    about:{ko:'각진 머리판을 못 장식으로 둘렀습니다. 흰색 틀에 낮은 발판을 달았고, 모서리에 작은 조각을 넣었습니다.'},
    photos:{wh:2}}
]

export const contacts = {
  whatsapp:'https://wa.me/821071288253',
  kakao:'https://pf.kakao.com/_jPddn/chat',
  line:'https://line.me/ti/p/EaSnWXEeYj'
}
