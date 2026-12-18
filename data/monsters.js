/* 漢字ワールドの なかま（さいしょの 3びき＋ステージで なかまに なる 24ひき）
   img：assets/characters/ の 画像（Gemini で 作る）。画像が まだ ない あいだは 絵文字で 表示する。
   evo：しんかの 3だんかいの 絵文字（みならい・ひとりだち・でんせつ）。evo[0] は em と 同じ。 */
const MONSTERS = {
  // さいしょに えらぶ なかま（算数ワールドの せんし・まほうつかい・ゆみつかい の とくぎを ひきつぐ）
  fumineko:    { em:"🐱", evo:["🐱","🐈","🐯"], name:"フミネコ",     img:"start_fumineko",   start:true, skill:"minuku" },
  mimiusa:     { em:"🐰", evo:["🐰","🐇","🦘"], name:"ミミウサ",     img:"start_mimiusa",    start:true, skill:"tate" },
  penpen:      { em:"🐧", evo:["🐧","🦭","🐋"], name:"ペンペン",     img:"start_penpen",     start:true, skill:"shibori" },
  // 3年 ことのはの 森
  keroyomi:    { em:"🐸", evo:["🐸","🦎","🐍"], name:"ケロヨミ",     img:"g3_keroyomi", skill:"minuku" },
  kakimushi:   { em:"🐛", evo:["🐛","🐜","🪲"], name:"カキムシ",     img:"g3_kakimushi", skill:"tate" },
  okurimaimai: { em:"🐌", evo:["🐌","🐚","🐢"], name:"オクリマイマイ", img:"g3_okurimaimai", skill:"shibori" },
  bushuten:    { em:"🐞", evo:["🐞","🦗","🦏"], name:"ブシュテン",   img:"g3_bushuten", skill:"minuku" },
  tsunagibachi:{ em:"🐝", evo:["🐝","🍯","🌻"], name:"ツナギバチ",   img:"g3_tsunagibachi", skill:"tate" },
  onkun:       { em:"🐥", evo:["🐥","🐓","🦅"], name:"オンクン",     img:"g3_onkun", skill:"shibori" },
  // 4年 もじの 王国
  makimonon:   { em:"📜", evo:["📜","📖","📚"], name:"マキモノン",   img:"g4_makimonon", skill:"minuku" },
  fudemaru:    { em:"🖌️", evo:["🖌️","🖋️","🪄"], name:"フデマル",     img:"g4_fudemaru", skill:"tate" },
  bushubar:    { em:"🦫", evo:["🦫","🦦","🐻"], name:"ブシュバー",   img:"g4_bushubar", skill:"shibori" },
  urakoumori:  { em:"🦇", evo:["🦇","🦉","🌑"], name:"ウラコウモリ", img:"g4_urakoumori", skill:"minuku" },
  maneoumu:    { em:"🦜", evo:["🦜","🦚","🌟"], name:"マネオウム",   img:"g4_maneoumu", skill:"tate" },
  tsumiking:   { em:"🧱", evo:["🧱","🏠","🏯"], name:"ツミキング",   img:"g4_tsumiking", skill:"shibori" },
  // 5年 いにしえの さばく
  tsuboyomi:   { em:"🏺", evo:["🏺","🗿","🏛️"], name:"ツボヨミ",     img:"g5_tsuboyomi", skill:"minuku" },
  rampun:      { em:"🪔", evo:["🪔","🕯️","☀️"], name:"ランプン",     img:"g5_rampun", skill:"tate" },
  douonwani:   { em:"🐊", evo:["🐊","🦈","🌊"], name:"ドウオンワニ", img:"g5_douonwani", skill:"shibori" },
  kumirakuda:  { em:"🐪", evo:["🐪","🐫","🐘"], name:"クミラクダ",   img:"g5_kumirakuda", skill:"minuku" },
  yojisaurus:  { em:"🦖", evo:["🦖","🦕","🌋"], name:"ヨジザウルス", img:"g5_yojisaurus", skill:"tate" },
  magiramingo: { em:"🦩", evo:["🦩","🌴","🏝️"], name:"マギラミンゴ", img:"g5_magiramingo", skill:"shibori" },
  // 6年 ことだまの 空
  hatoyomi:    { em:"🕊️", evo:["🕊️","🦢","🌠"], name:"ハトヨミ",     img:"g6_hatoyomi", skill:"minuku" },
  fudedragon:  { em:"🐉", evo:["🐉","🌪️","⚡"], name:"フデドラゴン", img:"g6_fudedragon", skill:"tate" },
  nitachou:    { em:"🦋", evo:["🦋","🌸","✨"], name:"ニタチョウ",   img:"g6_nitachou", skill:"shibori" },
  wazalion:    { em:"🦁", evo:["🦁","🐅","🔥"], name:"ワザライオン", img:"g6_wazalion", skill:"minuku" },
  hangetsun:   { em:"🌗", evo:["🌗","🌕","🪐"], name:"ハンゲツン",   img:"g6_hangetsun", skill:"tate" },
  nijikumo:    { em:"🌈", evo:["🌈","⛈️","🌌"], name:"ニジクモ",     img:"g6_nijikumo", skill:"shibori" },
};
if (typeof module !== 'undefined') module.exports = { MONSTERS };
