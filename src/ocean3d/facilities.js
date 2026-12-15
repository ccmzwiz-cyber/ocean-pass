// Positions in model coordinates. Horizontal proportions are illustrative.
export const facilities = {
  deepstation: {
    name: '딥스테이션', city:'용인', depth:36,
    url: new URL('./DeepStation.glb',import.meta.url).href, poster:'/deepstation-preview.png',
    target:[10.7,-12.8,9.3], direction:[.38,.51,1], distance:[106,81],
    labels:[[1.3,-1.4,12,'입수 구간'],[2,17.1,1.6,'얕은 수역'],[5,8.6,6.8,'플랫폼'],[10,16,7.4,'나무 구조물'],[16,6,14,'다이빙풀'],[36,13.72,13.12,'딥탱크']],
    note:'공식 단면도와 사진을 바탕으로 재구성한 추정 모형'
  },
  osan: {
    name: '오산 테마잠수풀', city:'오산', depth:10,
    url: new URL('./Osan.glb',import.meta.url).href, poster:'/osan-view.jpg',
    target:[12.5,-2.65,6], direction:[.54,.59,1], distance:[58,65],
    labels:[[1.5,2.9,6.5,'입수 구간'],[5,10,6.3,'중간 구간'],[10,20.3,7.4,'깊은 구간']],
    note:'TSN 공식 안내의 최대 수심은 11m입니다. 이 모형은 방문기 기준으로 10m까지 표현했습니다.'
  },
  suwon: {
    name:'수원 스포츠아일랜드',city:'수원',depth:5,
    url: new URL('./Suwon.glb',import.meta.url).href,poster:'/suwon-view.jpg',
    target:[16,2.1,12],direction:[.55,.59,1],distance:[89,99],
    labels:[[5,23.7,17,'전용 잠수풀']],
    note:'전용 잠수풀을 재구성한 모형으로, 수평 비율과 시설물 배치는 추정입니다.'
  }
}
