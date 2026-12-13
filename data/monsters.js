/* 漢字ワールドの なかま（さいしょの 3びき＋ステージで なかまに なる 24ひき）
   img：assets/characters/ の 画像（Gemini で 作る）。画像が まだ ない あいだは em（絵文字）で 表示する。 */
const MONSTERS = {
  // さいしょに えらぶ なかま（算数ワールドの せんし・まほうつかい・ゆみつかい の とくぎを ひきつぐ）
  fumineko:    { em:"🐱", name:"フミネコ",     img:"start_fumineko",   start:true, skill:"minuku" },
  mimiusa:     { em:"🐰", name:"ミミウサ",     img:"start_mimiusa",    start:true, skill:"tate" },
  penpen:      { em:"🐧", name:"ペンペン",     img:"start_penpen",     start:true, skill:"shibori" },
  // 3年 ことのはの 森
  keroyomi:    { em:"🐸", name:"ケロヨミ",     img:"g3_keroyomi", skill:"minuku" },
  kakimushi:   { em:"🐛", name:"カキムシ",     img:"g3_kakimushi", skill:"tate" },
  okurimaimai: { em:"🐌", name:"オクリマイマイ", img:"g3_okurimaimai", skill:"shibori" },
  bushuten:    { em:"🐞", name:"ブシュテン",   img:"g3_bushuten", skill:"minuku" },
  tsunagibachi:{ em:"🐝", name:"ツナギバチ",   img:"g3_tsunagibachi", skill:"tate" },
  onkun:       { em:"🐥", name:"オンクン",     img:"g3_onkun", skill:"shibori" },
  // 4年 もじの 王国
  makimonon:   { em:"📜", name:"マキモノン",   img:"g4_makimonon", skill:"minuku" },
  fudemaru:    { em:"🖌️", name:"フデマル",     img:"g4_fudemaru", skill:"tate" },
  bushubar:    { em:"🦫", name:"ブシュバー",   img:"g4_bushubar", skill:"shibori" },
  urakoumori:  { em:"🦇", name:"ウラコウモリ", img:"g4_urakoumori", skill:"minuku" },
  maneoumu:    { em:"🦜", name:"マネオウム",   img:"g4_maneoumu", skill:"tate" },
  tsumiking:   { em:"🧱", name:"ツミキング",   img:"g4_tsumiking", skill:"shibori" },
  // 5年 いにしえの さばく
  tsuboyomi:   { em:"🏺", name:"ツボヨミ",     img:"g5_tsuboyomi", skill:"minuku" },
  rampun:      { em:"🪔", name:"ランプン",     img:"g5_rampun", skill:"tate" },
  douonwani:   { em:"🐊", name:"ドウオンワニ", img:"g5_douonwani", skill:"shibori" },
  kumirakuda:  { em:"🐪", name:"クミラクダ",   img:"g5_kumirakuda", skill:"minuku" },
  yojisaurus:  { em:"🦖", name:"ヨジザウルス", img:"g5_yojisaurus", skill:"tate" },
  magiramingo: { em:"🦩", name:"マギラミンゴ", img:"g5_magiramingo", skill:"shibori" },
  // 6年 ことだまの 空
  hatoyomi:    { em:"🕊️", name:"ハトヨミ",     img:"g6_hatoyomi", skill:"minuku" },
  fudedragon:  { em:"🐉", name:"フデドラゴン", img:"g6_fudedragon", skill:"tate" },
  nitachou:    { em:"🦋", name:"ニタチョウ",   img:"g6_nitachou", skill:"shibori" },
  wazalion:    { em:"🦁", name:"ワザライオン", img:"g6_wazalion", skill:"minuku" },
  hangetsun:   { em:"🌗", name:"ハンゲツン",   img:"g6_hangetsun", skill:"tate" },
  nijikumo:    { em:"🌈", name:"ニジクモ",     img:"g6_nijikumo", skill:"shibori" },
};
if (typeof module !== 'undefined') module.exports = { MONSTERS };
