// Chinese (Mandarin) → Korean reading (기본 발음 안내, no API key needed).
//
// Chinese characters do not spell their sound, so unlike the Latin/Cyrillic
// readers this one is a dictionary of common travel words and characters read
// in Mandarin, matched longest-first across the text: 你好 → 니하오,
// 多少钱 → 둬사오 치엔, 谢谢 → 셰셰. A character outside the dictionary shows
// as '?' — a Gemini key gives a complete, natural reading.

const WORDS: Record<string, string> = {
  // Greetings & set phrases
  你好: '니하오',
  您好: '닌하오',
  大家好: '따자하오',
  早上好: '짜오샹하오',
  晚上好: '완샹하오',
  谢谢: '셰셰',
  谢谢你: '셰셰니',
  不客气: '부커치',
  对不起: '뚜이부치',
  没关系: '메이관시',
  再见: '짜이찌엔',
  请问: '칭원',
  请等一下: '칭덩이샤',
  等一下: '덩이샤',
  多少钱: '둬사오치엔',
  太贵了: '타이꾸이러',
  便宜一点: '피엔이이디엔',
  可以: '커이',
  不可以: '부커이',
  没问题: '메이원티',
  我不懂: '워부둥',
  我听不懂: '워팅부둥',
  你会说英语吗: '니후이슈어잉위마',
  我会说韩语: '워후이슈어한위',
  救命: '지우밍',
  帮帮我: '방방워',
  请帮我: '칭방워',
  洗手间在哪里: '시서우지엔짜이나리',
  厕所在哪里: '처쒀짜이나리',
  在哪里: '짜이나리',
  这是什么: '저스선머',
  好吃: '하오츠',
  很好: '헌하오',
  我要这个: '워야오저거',
  我要: '워야오',
  不要: '부야오',
  我饿了: '워어러',
  我渴了: '워커러',
  // People
  我: '워',
  你: '니',
  您: '닌',
  他: '타',
  她: '타',
  我们: '워먼',
  你们: '니먼',
  他们: '타먼',
  朋友: '펑요우',
  老师: '라오스',
  先生: '시엔생',
  小姐: '시아오제',
  医生: '이생',
  警察: '징차',
  家人: '쟈런',
  // Verbs
  是: '스',
  不是: '부스',
  有: '요우',
  没有: '메이요우',
  要: '야오',
  去: '취',
  来: '라이',
  买: '마이',
  卖: '마이',
  吃: '츠',
  喝: '허',
  看: '칸',
  听: '팅',
  说: '슈어',
  走: '조우',
  坐: '쭤',
  开: '카이',
  关: '꽌',
  给: '게이',
  等: '덩',
  找: '자오',
  知道: '즈따오',
  不知道: '부즈따오',
  喜欢: '시환',
  想: '시앙',
  能: '넝',
  帮忙: '방망',
  付钱: '푸치엔',
  换钱: '환치엔',
  // Food & drink
  水: '슈이',
  茶: '차',
  咖啡: '카페이',
  啤酒: '피지우',
  饭: '판',
  米饭: '미판',
  面条: '미엔티아오',
  牛肉: '니우러우',
  猪肉: '주러우',
  鸡肉: '지러우',
  鱼: '위',
  水果: '슈이궈',
  蔬菜: '수차이',
  盐: '옌',
  糖: '탕',
  辣: '라',
  菜单: '차이딴',
  // Travel & places
  钱: '치엔',
  手机: '서우지',
  电话: '디엔화',
  票: '피아오',
  护照: '후자오',
  行李: '싱리',
  包: '바오',
  地图: '디투',
  车站: '처잔',
  火车站: '훠처잔',
  机场: '지창',
  地铁: '디티에',
  出租车: '추쭈처',
  公交车: '꽁쟈오처',
  酒店: '지우디엔',
  饭店: '판디엔',
  餐厅: '찬팅',
  医院: '이위엔',
  药店: '야오디엔',
  银行: '인항',
  商店: '샹디엔',
  市场: '스창',
  超市: '차오스',
  厕所: '처쒀',
  房间: '팡지엔',
  路: '루',
  门: '먼',
  出口: '추커우',
  入口: '루커우',
  左边: '쭤볜',
  右边: '요우볜',
  前面: '치엔미엔',
  后面: '허우미엔',
  这里: '저리',
  那里: '나리',
  地方: '디팡',
  时间: '스지엔',
  今天: '진티엔',
  明天: '밍티엔',
  昨天: '쭤티엔',
  现在: '시엔짜이',
  早上: '짜오샹',
  上午: '샹우',
  下午: '시아우',
  中午: '종우',
  晚上: '완샹',
  星期: '싱치',
  月: '위에',
  年: '니엔',
  // Adjectives & small words
  大: '다',
  小: '시아오',
  好: '하오',
  不好: '부하오',
  很: '헌',
  多: '둬',
  少: '사오',
  快: '콰이',
  慢: '만',
  热: '러',
  冷: '렁',
  贵: '꾸이',
  便宜: '피엔이',
  近: '진',
  远: '위엔',
  新: '신',
  旧: '지우',
  和: '허',
  也: '예',
  都: '도우',
  不: '부',
  太: '타이',
  一点: '이디엔',
  个: '거',
  只: '즈',
  // Numbers
  零: '링',
  一: '이',
  二: '얼',
  两: '리앙',
  三: '산',
  四: '스',
  五: '우',
  六: '리우',
  七: '치',
  八: '바',
  九: '지우',
  十: '스',
  百: '바이',
  千: '치엔',
  万: '완',
  几: '지',
}

const MAX_WORD = Object.keys(WORDS).reduce((n, k) => Math.max(n, k.length), 0)

const PUNCT: Record<string, string> = {
  '，': ',',
  '。': '.',
  '！': '!',
  '？': '?',
  '、': ',',
  '：': ':',
  '；': ';',
  '（': '(',
  '）': ')',
  '《': '"',
  '》': '"',
  '“': '"',
  '”': '"',
  '‘': "'",
  '’': "'",
  '—': '-',
  '…': '…',
  '「': '"',
  '」': '"',
}

const CJK = /[\u3400-\u9fff\uf900-\ufaff]/

/** Reads a Mandarin sentence in Hangul as far as the dictionary knows it. */
export function chineseToHangul(text: string): string {
  const clean = text.trim()
  if (!clean) return ''
  let out = ''
  let lastCjk = false
  for (let i = 0; i < clean.length; ) {
    const ch = clean[i]
    if (/\s/.test(ch)) {
      if (out && !out.endsWith(' ')) out += ' '
      lastCjk = false
      i += 1
      continue
    }
    if (PUNCT[ch]) {
      out = out.replace(/ $/, '') + PUNCT[ch]
      if (!out.endsWith(' ')) out += ' '
      lastCjk = false
      i += 1
      continue
    }
    if (CJK.test(ch)) {
      let hit = ''
      for (let len = Math.min(MAX_WORD, clean.length - i); len >= 1; len--) {
        const cand = clean.slice(i, i + len)
        if (WORDS[cand]) {
          hit = cand
          break
        }
      }
      if (hit) {
        if (lastCjk && out && !out.endsWith(' ')) out += ' '
        out += WORDS[hit]
        i += hit.length
      } else {
        out += '?'
        i += 1
      }
      lastCjk = true
      continue
    }
    // Latin letters, digits, other punctuation: keep as written.
    out += ch
    lastCjk = false
    i += 1
  }
  return out.replace(/\s+/g, ' ').replace(/\s+([,.!?:;])/g, '$1').trim()
}
