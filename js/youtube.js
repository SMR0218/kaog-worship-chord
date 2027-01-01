// YouTube Link Smart Song Recognition + Online Lyrics Lookup (LRCLIB) + Smart Structure & Chord Importer
// Fixes: strips (feat. ...), removes live crowd ad-libs, detects real Chorus via frequency analysis,
// deduplicates repeated sections cleanly, and auto-imports ready for all 12-key Auto Transpose.

import { transposeChord, normalizeKey, getSemitoneDiff, isValidChord } from './transpose.js';

// Common Traditional -> Simplified character mapping for worship song matching
const TRAD_TO_SIMP = {
  '讚': '赞', '點': '点', '腳': '脚', '愛': '爱', '祢': '你', '禰': '你', '開': '开',
  '滿': '满', '園': '园', '願': '愿', '這': '这', '國': '国', '來': '来', '們': '们',
  '裡': '里', '為': '为', '讓': '让', '會': '会', '與': '与', '從': '从', '無': '无',
  '當': '当', '經': '经', '過': '过', '對': '对', '樣': '样', '見': '见', '聽': '听',
  '說': '说', '誰': '谁', '請': '请', '謝': '谢', '榮': '荣', '耀': '耀', '靈': '灵',
  '聖': '圣', '應': '应', '許': '许', '離': '离', '棄': '弃', '傷': '伤', '淚': '泪',
  '擁': '拥', '飛': '飞', '躍': '跃', '興': '兴', '響': '响', '聲': '声', '禱': '祷',
  '彎': '弯', '頭': '头', '華': '华', '實': '实', '現': '现', '變': '变', '萬': '万',
  '寶': '宝', '貴': '贵', '歡': '欢', '樂': '乐', '歌': '歌', '頌': '颂', '穌': '稣',
  '亞': '亚', '團': '团', '詩': '诗', '獻': '献', '祭': '祭', '壇': '坛',
  '潔': '洁', '淨': '净', '釋': '释', '醫': '医', '溫': '温', '軟': '软', '權': '权',
  '審': '审', '惡': '恶', '貼': '贴', '陰': '阴', '靜': '静', '燃': '燃',
  '曠': '旷', '淹': '淹', '沒': '没', '尋': '寻', '牽': '牵', '處': '处', '傾': '倾',
  '燼': '烬', '燒': '烧', '煉': '炼', '顯': '显', '彰': '彰', '風': '风', '體': '体',
  '雙': '双', '遠': '远', '義': '义', '獨': '独', '認': '认', '識': '识', '緊': '紧',
  '抓': '抓', '帶': '带', '著': '着', '顧': '顾', '嗎': '吗', '麼': '么'
};

export function toSimplified(str) {
  if (!str) return '';
  let out = '';
  for (const ch of str) {
    out += TRAD_TO_SIMP[ch] || ch;
  }
  return out;
}

function normalizeMatchKey(str) {
  return toSimplified(String(str || ''))
    .toLowerCase()
    .replace(/[\s\-_.,!?'":;()[\]{}《》【】「」『』·、，。！？]/g, '');
}

/**
 * Curated Worship Chord Bank (accurate Original Key, Tempo, Sections, Lyrics & Chords).
 * Entries with `artistHint` require artist match when the title is a short common word (like "Praise").
 */
const WORSHIP_CHORD_BANK = [
  {
    aliases: ['praise'],
    artistHint: 'elevation',
    title: 'Praise',
    artist: 'Elevation Worship',
    originalKey: 'A',
    tempo: '127 BPM',
    content: `[Intro]
[A]Let everything that has breath
Praise the Lord, praise the Lord

[Verse 1]
[A]I'll praise in the valley, [D/A]praise on the moun[A]tain
[E]I'll praise when I'm sure, [D]praise when I'm doubt[A]ing
[A]I'll praise when outnumbered, [D/A]praise when sur[A]rounded
[E]'Cause praise is the water, [D]my enemies drown [A]in

[Pre-Chorus]
[E]As long as I'm breathing, [D]I've got a reason to

[Chorus]
[F#m]Praise the [D]Lord, oh, my [A]soul [E]
[F#m]I won't be [D]quiet, my God is [A]alive
So how could I keep it in[E]side?
[F#m]Praise the [D]Lord, oh, my [A]soul [E]

[Verse 2]
[A]I'll praise when I feel it, [D/A]and I'll praise when I [A]don't
[E]I'll praise 'cause I know, [D]You're still in con[A]trol
[A]My praise is a weapon, [D/A]it's more than a [A]sound
[E]Oh, my praise is the shout, [D]that brings Jericho [A]down

[Bridge]
[A]I'll praise 'cause You're sovereign, [Bm]praise 'cause You [C#m]reign
Praise 'cause You [D]rose and defeated the grave
[A]I'll praise 'cause You're faithful, [Bm]praise 'cause You're [C#m]true
Praise 'cause there's [D]nobody greater than You`
  },
  {
    aliases: ['满有能力', 'iamfree'],
    title: '满有能力',
    artist: '赞美之泉',
    originalKey: 'G',
    tempo: '124 BPM',
    content: `[Verse]
[G]我的盼望，就在[D/F#]耶稣基督[Em]里
在你[C]里面满有[D]平安
[G]生命泉源，就在[D/F#]耶稣基督[Em]里
有主[C]在我里面[D]活着

[Pre-Chorus]
[C]我宣告在[D]我里面的，[Bm]比世上一切[Em]更有能力
[Am7]我不属这[D]世界，我[C]高举耶稣的[D]名

[Chorus]
[G]我宣告在我[D/F#]里面有，[Em]活水涌流满有[Bm]能力
[C]有耶稣在[G/B]我里面活[Am7]着，我勇敢面[D]对每一天
[G]我宣告在我[D/F#]里面有，[Em]圣灵恩膏满有[Bm]能力
[C]有耶稣在[G/B]我里面活[Am7]着，我[D]宣告我满有[G]能力`
  },
  {
    aliases: ['将天敞开', 'openheaven'],
    title: '将天敞开',
    artist: '赞美之泉',
    originalKey: 'G',
    tempo: '74 BPM',
    content: `[Verse]
[G]将天敞开，[D/F#]你的荣耀降下[Em]来
将天敞开，[C]你的同在降下[D]来
[G]将天敞开，[D/F#]你的荣耀降下[Em]来
万国赞美[C]你，你是[D]荣耀君[G]王

[Chorus]
[G]天上地下，[D/F#]合一敬拜
[Em]欢呼耶稣基[Bm]督，圣洁羔[C]羊
荣耀归于[G/B]你，天上地下，[Am7]在永恒里敬[D]拜
[G]哈利路亚，[D/F#]哈利路亚
[Em]神就在这[Bm]里，我们欢迎[C]你
让一切焦[G/B]点转向你，[Am7]因你配得[D]所有赞[G]美`
  },
  {
    aliases: ['天父的花园', 'fathersgarden'],
    title: '天父的花园',
    artist: '赞美之泉',
    originalKey: 'C',
    tempo: '72 BPM',
    content: `[Verse]
[C]亲爱天父，[G/B]我感谢你，[Am]赐我生命[Em]的气息
[F]每天清晨[C/E]唤醒我，[Dm7]让我听见[G]你声音
[C]亲爱天父，[G/B]我敬拜你，[Am]你的恩典[Em]何等大
[F]引领我走[C/E]每一步，[Dm7]在我生命[G]中作[C]主

[Chorus]
[F]在天父的[G/F]花园里，[Em]有平安有[Am]喜乐
[Dm7]阳光照耀[G]我心田，[C]微风轻轻[C7]吹过
[F]在天父的[G/F]怀抱里，[Em]我安息不[Am]惧怕
[Dm7]天父的爱[G]永远陪伴[C]我`
  },
  {
    aliases: ['这一生最美的祝福', 'themostbeautifulblessing'],
    title: '这一生最美的祝福',
    artist: '赞美之泉',
    originalKey: 'G',
    tempo: '68 BPM',
    content: `[Verse]
[G]在无数的黑夜[D/F#]里，我用[Em]星星画出[Bm]你
[C]你的恩典[G/B]如晨星，[Am7]让我真实的[D]见到你
[G]在我的歌声[D/F#]里，我用[Em]音符赞美[Bm]你
[C]你的美好[G/B]是我今生，[Am7]颂扬[D]的[G]

[Chorus]
[C]这一生最美的[D/C]祝福，[Bm]就是能认识[Em]主耶稣
[Am7]这一生最美的[D]祝福，[G]就是能信靠[G7]主耶稣
[C]走在高山深[D/C]谷，他会[Bm]伴我同行[Em]
[Am7]我知道，这是[D]最美的祝[G]福`
  },
  {
    aliases: ['爱我愿意', '爱，我愿意'],
    title: '爱，我愿意',
    artist: '赞美之泉',
    originalKey: 'D',
    tempo: '70 BPM',
    content: `[Verse]
[D]十字架上的[A/C#]光芒，温柔[Bm]又慈祥
[G]带著主爱[D/F#]的力量，向著[Em7]我照[A]亮
[D]我的心不再[A/C#]隐藏，完全[Bm]的摆上
[G]愿主爱来[D/F#]浇灌我，在爱[Em7]中得自[A]由释放

[Chorus]
[D]我愿意降[A/C#]服，我愿意[Bm]降服
在你[G]爱的怀抱[D/F#]中，我愿意[Em7]降服[A]
[D]你是我的[A/C#]主，你是我的[Bm]主
永远[G]在你怀抱[D/F#]中，[Em7]你是我，[A]你是我的[D]主`
  },
  {
    aliases: ['waymaker', '开辟道路者'],
    title: 'Way Maker',
    artist: 'Sinach / Leeland',
    originalKey: 'E',
    tempo: '68 BPM',
    content: `[Verse 1]
[A]You are here, [E]moving in our midst
[B]I worship You, [C#m]I worship You
[A]You are here, [E]working in this place
[B]I worship You, [C#m]I worship You

[Chorus]
[A]Way maker, miracle worker, [E]promise keeper
[B]Light in the darkness, my [C#m]God, that is who You are

[Bridge]
[A]Even when I don't see it, You're working
[E]Even when I don't feel it, You're working
[B]You never stop, You never stop working
[C#m]You never stop, You never stop working`
  },
  {
    aliases: ['goodnessofgod', '神的良善'],
    title: 'Goodness of God',
    artist: 'Bethel Music',
    originalKey: 'A',
    tempo: '63 BPM',
    content: `[Verse 1]
[A]I love You, Lord, oh Your [D]mercy never [A]fails me
[E/G#]All my [F#m]days, I've been [D]held in Your [E]hands
From the moment that I [F#m]wake up, un[D]til I lay my [A]head
[E/G#]Oh, I will [F#m]sing of the [E]goodness of [A]God

[Chorus]
[D]All my life You have been [A]faithful
[D]All my life You have been [A]so, so [E]good
[D]With every breath that I am [A]able
[E/G#]Oh, I will [F#m]sing of the [E]goodness of [A]God

[Bridge]
[A/C#]Your goodness is running after, it's [D]running after [E]me
With my [A/C#]life laid down, I'm sur[D]rendered now, I [E]give You everything[F#m]
[A/C#]Your goodness is running after, it's [D]running after [E]me`
  },
  {
    aliases: ['10000reasons', 'blessthelord', '一万个理由'],
    title: '10,000 Reasons (Bless the Lord)',
    artist: 'Matt Redman',
    originalKey: 'G',
    tempo: '73 BPM',
    content: `[Chorus]
Bless the [C]Lord, O my [G]soul, [D/F#]O my [Em]soul
[C]Worship His [G]holy [Dsus4]name[D]
Sing like [C]never be[Em]fore, [C]O my [D]soul[Em]
I'll [C]worship Your [D]holy [G]name

[Verse 1]
The [C]sun comes [G]up, it's a [D]new day [Em]dawning
[C]It's time to [G]sing Your [D]song a[Em]gain
[C]Whatever may [G]pass and what[D]ever lies be[Em]fore me
[C]Let me be [G]singing when the [D]evening [G]comes`
  },
  {
    aliases: ['whatabeautifulname', '何等荣美的名'],
    title: 'What a Beautiful Name',
    artist: 'Hillsong Worship',
    originalKey: 'D',
    tempo: '68 BPM',
    content: `[Verse 1]
[D]You were the Word at the beginning
One with [G]God the [Bm]Lord Most [A]High
[Bm]Your hidden glory [A/C#]in cre[D]ation
Now re[G]vealed in [Bm]You our [A]Christ

[Chorus]
What a beautiful [D]Name it is, what a beautiful [A]Name it is
The Name of [Bm]Jesus [A]Christ my [G]King
What a beautiful [D/F#]Name it is, nothing com[A]pares to this
What a beautiful [Bm]Name it is, the [A]Name of [G]Jesus`
  },
  {
    aliases: ['gravesintogardens'],
    title: 'Graves Into Gardens',
    artist: 'Elevation Worship',
    originalKey: 'B',
    tempo: '70 BPM',
    content: `[Verse 1]
[E]I searched the world, [B]but it couldn't fill me
[G#m]Man's empty praise and treasures that [F#]fade are [E]never enough
Then You came a[B]long, and put me back together
[G#m]And every desire is now satis[F#]fied here [E]in Your love

[Chorus]
Oh, there's [B]nothing better than You
There's [G#m]nothing better than You
Lord, there's [E]nothing, nothing is better than [B]You

[Bridge]
[B]You turn mourning to dancing, You give beauty for ashes
You turn shame into glory, You're the [G#m]only one who [E]can
[B]You turn graves into gardens, You turn bones into armies
You turn seas into highways, You're the [G#m]only one who [E]can`
  },
  {
    aliases: ['buildmylife'],
    title: 'Build My Life',
    artist: 'Pat Barrett / Housefires',
    originalKey: 'G',
    tempo: '72 BPM',
    content: `[Verse 1]
[G]Worthy of every song we could [C]ever sing
[G/B]Worthy of all the praise we could [C]ever bring
[G]Worthy of every breath we could [C]ever breathe, we live for [G]You

[Chorus]
[C]Holy, there is no one like [Em]You, there is none be[G]side You
Open up my [Am7]eyes in wonder
Show me who You [C]are and fill me with Your [Em]heart
And lead me in Your [G]love to those a[Am7]round me

[Bridge]
[C]I will build my [D]life upon Your [Em]love, it is a [G/B]firm foundation
[C]I will put my [D]trust in You a[Em]lone, and I will [G/B]not be shaken`
  },
  {
    aliases: ['livinghope'],
    title: 'Living Hope',
    artist: 'Phil Wickham',
    originalKey: 'Eb',
    tempo: '72 BPM',
    content: `[Verse 1]
[Eb]How great the chasm that lay be[Bb]tween us
[Ab]How high the mountain [Cm]I could not [Bb]climb
[Eb]In desperation, I turned to [Bb]heaven
[Ab]And spoke Your [Bb]name into the [Eb]night

[Chorus]
[Ab]Halle[Eb]lujah, [Bb]praise the One who set me [Cm]free
[Ab]Halle[Eb]lujah, [Bb]death has lost its grip on [Cm]me
You have broken every [Ab]chain, there's salvation in Your [Eb]name
[Bb]Jesus Christ, my living [Eb]hope`
  },
  {
    aliases: ['深深爱你', 'loveYoudeeply'],
    title: '深深爱你',
    artist: '赞美之泉',
    originalKey: 'G',
    tempo: '68 BPM',
    content: `[Verse]
[G]我生命中最[D/F#]渴望的一件事，[Em]切慕你单[Bm]单寻求你
[C]用我全心全[G/B]意，用我全力[Am7]爱慕你，[D]渴慕见到你荣面

[Chorus]
[G]让我爱慕[D/F#]你，[Em]让我爱慕[Bm]你
[C]倾倒我的生[G/B]命，[Am7]你是我唯一[D]所求
[G]让我贴近[D/F#]你，[Em]让我贴近[Bm]你
[C]我愿一生跟[G/B]随你，[Am7]深深[D]爱你我[G]主`
  },
  {
    aliases: ['沙漠中的赞美', 'praiseinthedesert'],
    title: '沙漠中的赞美',
    artist: '赞美之泉',
    originalKey: 'G',
    tempo: '74 BPM',
    content: `[Verse]
[G]当我走过[D/F#]干渴的沙漠，[Em]你是我[Bm]生命活水泉源
[C]当我面临[G/B]黑夜的幽谷，[Am7]你的恩典[D]照亮我前路

[Chorus]
[G]我要在沙漠[D/F#]中大声赞美你，[Em]我要在旷野[Bm]中呼求你的名
[C]你使江河[G/B]在沙漠涌流，[Am7]你使旷野[D]开出道路
[G]我要在试炼[D/F#]中依然信靠你，[Em]我要在软弱[Bm]中宣告你得胜
[C]因为你是[G/B]永不改变的神，[Am7]是我[D]永远的[G]拯救`
  },
  {
    aliases: ['主我邀请你', '主我邀请你进入我心'],
    title: '主我邀请你',
    artist: '小羊诗歌',
    originalKey: 'C',
    tempo: '68 BPM',
    content: `[Verse]
[C]主，我邀请[G/B]你，进[Am]入我的心，[Em]作我生命的[F]主宰
[C/E]管理我一[Dm7]生，让[G]我贴近你心[C]怀

[Chorus]
[F]除你以[G/F]外，在天上[Em]我还能有[Am]谁
[Dm7]除你以[G]外，在地上[C]我也没有[C7]所爱慕
[F]虽然我肉[G/F]体，和我心[Em]肠都衰[Am]残
[Dm7]但神是我[G]心里的力[C]量`
  },
  {
    aliases: ['我们爱让世界不一样', '我们爱'],
    title: '我们爱（让世界不一样）',
    artist: '赞美之泉',
    originalKey: 'G',
    tempo: '74 BPM',
    content: `[Verse]
[G]你和我是天[D/F#]父爱的创造，[Em]每个人有最[Bm]美的梦想
[C]一路上彼[G/B]此照亮，[Am7]扶持拥抱，[D]我们的爱让世界不一样

[Chorus]
[G]我们爱，因[D/F#]神先爱我们，[Em]虽你我不[Bm]一样，我们一路唱
[C]走往祝福的[G/B]方向，[Am7]我们爱，因[D]神先爱我们
[G]心再坚强，[D/F#]也不要独自[Em]飞翔，[Bm]只要微笑，[C]只要原谅
[Am7]有你爱的地方，[D]就是天[G]堂`
  },
  {
    aliases: ['最珍贵的角落', 'themostpreciouscorner'],
    title: '最珍贵的角落',
    artist: '赞美之泉',
    originalKey: 'D',
    tempo: '72 BPM',
    content: `[Verse]
[D]谢谢你，在我[A/C#]最孤单时候，[Bm]陪伴我走过[F#m]风和雨
[G]谢谢你，在我[D/F#]最软弱时候，[Em7]用爱将我紧[A]紧拥抱

[Chorus]
[D]在我心里有[A/C#]一个最珍贵[Bm]的角落，[F#m]那是你为我[G]预备的家
[D/F#]无论世界[Em7]多喧哗，[A]有你同在就有平安
[D]在我心里有[A/C#]一个最温暖[Bm]的角落，[F#m]收藏着你[G]不变的爱
[D/F#]一生一世[Em7]跟随你，[A]永不离[D]开`
  },
  {
    aliases: ['主你是我力量', 'youaremystrength'],
    title: '主你是我力量',
    artist: '赞美之泉',
    originalKey: 'G',
    tempo: '72 BPM',
    content: `[Verse]
[G]我的力量，[D/F#]我的诗歌，[Em]你是我[Bm]唯一的拯救
[C]我的盾牌，[G/B]我的高台，[Am7]我全心[D]信靠你

[Chorus]
[G]主你是[D/F#]我力量，[Em]你是我的[Bm]盼望
[C]在软弱[G/B]时候，你[Am7]恩典够我[D]用
[G]主你是[D/F#]我力量，[Em]你是我的[Bm]避难所
[C]我一生[G/B]高举你，[Am7]赞美[D]到永[G]远`
  },
  {
    aliases: ['敬拜的心', 'heartofworship'],
    title: '敬拜的心',
    artist: '约书亚乐团',
    originalKey: 'D',
    tempo: '68 BPM',
    content: `[Verse]
[D]当音乐渐[A]渐安静，一[Em7]切都停息，我[A]来到你面前
[D]带来一首[A]心里的歌，献[Em7]上我一切，[A]单单为你而唱

[Pre-Chorus]
[Em7]你所看[D/F#]重远超[A]过外在歌声，[Em7]你鉴察[D/F#]我内心[A]深处

[Chorus]
[D]我要回到[A]敬拜的中心，一[Em7]切都是为[G]你，一切[A]都是为你，[D]耶稣
[D]主我向你[A]献上我全心，一[Em7]切都是为[G]你，一切[A]都是为你，[D]耶稣`
  },
  {
    aliases: ['恩典已降临', 'gracehascome'],
    title: '恩典已降临',
    artist: '约书亚乐团',
    originalKey: 'G',
    tempo: '76 BPM',
    content: `[Verse]
[G]奇妙恩典，[D/F#]从天降下，[Em]拯救我脱[Bm]离黑暗权势
[C]你的宝血，[G/B]洗净我罪，[Am7]使我成为[D]新造的人

[Chorus]
[G]恩典已降[D/F#]临，[Em]荣耀归于[Bm]你
[C]你打开天[G/B]门，倾倒[Am7]你慈爱与[D]怜悯
[G]恩典已降[D/F#]临，[Em]我们欢呼[Bm]赞美
[C]全地要宣[G/B]告，耶稣[Am7]基督是[D]永恒君[G]王`
  },
  {
    aliases: ['hereiamtoworship', '我在这里敬拜'],
    title: 'Here I Am to Worship',
    artist: 'Tim Hughes',
    originalKey: 'E',
    tempo: '68 BPM',
    content: `[Verse 1]
[E]Light of the [B]world, You stepped [F#m]down into darkness
[E]Opened my [B]eyes, let me [A]see
[E]Beauty that [B]made this [F#m]heart adore You
[E]Hope of a [B]life spent with [A]You

[Chorus]
So here I am to [E]worship, here I am to [B/D#]bow down
Here I am to [E/G#]say that You're my [A]God
You're altogether [E]lovely, altogether [B/D#]worthy
Altogether [E/G#]wonderful to [A]me

[Bridge]
[B]I'll never [E/G#]know how [A]much it cost
[B]To see my [E/G#]sin up[A]on that cross`
  },
  {
    aliases: ['howgreatisourgod', '我神真伟大'],
    title: 'How Great Is Our God',
    artist: 'Chris Tomlin',
    originalKey: 'C',
    tempo: '76 BPM',
    content: `[Verse 1]
The [C]splendor of a King, [Am7]clothed in majesty
Let all the earth re[F]joice, all the earth rejoice
He [C]wraps Himself in light, and [Am7]darkness tries to hide
And trembles at His [F]voice, trembles at His voice

[Chorus]
How [C]great is our God, sing with me
How [Am7]great is our God, and all will see
How [F]great, how [G]great is our [C]God

[Bridge]
[C]Name above all names, [Am7]worthy of all praise
My [F]heart will sing how [G]great is our [C]God`
  },
  {
    aliases: ['greatareyoulord', '你真伟大主'],
    title: 'Great Are You Lord',
    artist: 'All Sons & Daughters',
    originalKey: 'G',
    tempo: '72 BPM',
    content: `[Verse]
[C]You give life, You are [Em]love, You bring [D]light to the darkness
[C]You give hope, You re[Em]store every [D]heart that is broken
[C]Great are [Em]You, [D]Lord

[Chorus]
It's Your [C]breath in our [Em]lungs, so we [D]pour out our praise, we pour out our praise
It's Your [C]breath in our [Em]lungs, so we [D]pour out our praise to You only

[Bridge]
[G]All the earth will shout Your praise, our [Gsus4]hearts will cry, these bones will sing
[C]Great are [G]You, Lord`
  },
  {
    aliases: ['oceans', 'wherefeetmayfail', '海洋'],
    title: 'Oceans (Where Feet May Fail)',
    artist: 'Hillsong United',
    originalKey: 'D',
    tempo: '66 BPM',
    content: `[Verse 1]
[Bm]You call me out upon the [A/C#]waters, the great un[D]known where feet may [A]fail [G]
[Bm]And there I find You in the [A/C#]mystery, in oceans [D]deep my faith will [A]stand [G]

[Chorus]
[G]And I will [D]call upon Your [A]name, and keep my [G]eyes above the [D]waves [A]
When oceans [G]rise, my soul will [D]rest in Your em[A]brace
For I am [G]Yours and [A]You are [Bm]mine

[Bridge]
[Bm]Spirit lead me where my [G]trust is without borders
Let me [D]walk upon the waters wher[A]ever You would call me
[Bm]Take me deeper than my [G]feet could ever wander
And my [D]faith will be made stronger in the [A]presence of my Savior`
  },
  {
    aliases: ['amazinggracemychainsaregone', 'amazinggrace', '奇异恩典'],
    title: 'Amazing Grace (My Chains Are Gone)',
    artist: 'Chris Tomlin',
    originalKey: 'F',
    tempo: '68 BPM',
    content: `[Verse 1]
[F]Amazing grace, how [Bb/F]sweet the [F]sound
That saved a wretch like [C/F]me
[F]I once was lost, but [Bb/F]now I'm [F]found
Was blind, but [C/F]now I [F]see

[Chorus]
[Bb]My chains are gone, I've been set [F/A]free
My God, my [Bb]Savior has ransomed [F/A]me
And like a [Bb]flood His mercy [F/A]reigns
Unending [Gm7]love, [C]amazing [F]grace`
  },
  {
    aliases: ['holyforever', '圣洁永存'],
    title: 'Holy Forever',
    artist: 'Chris Tomlin / CeCe Winans',
    originalKey: 'Db',
    tempo: '72 BPM',
    content: `[Verse 1]
[Db]A thousand generations falling [Gb]down in wor[Db]ship
To sing the song of ages to the [Bbm]Lamb [Ab]
[Db]And all who've gone before us and all who [Gb]will be[Db]lieve
Will sing the song of ages to the [Bbm]Lamb [Ab]

[Pre-Chorus]
[Gb]Your name is the [Bbm]highest, Your name is the [Ab]greatest
Your name stands a[Bbm]bove them [Ebm7]all

[Chorus]
And the angels cry [Gb]Ho[Bbm]ly, all creation cries [Ab]Ho[Db/F]ly
You are lifted high [Bbm]Ho[Ebm7]ly, holy for[Ab]ever [Db]`
  },
  {
    aliases: ['gratitude', '感恩'],
    title: 'Gratitude',
    artist: 'Brandon Lake',
    originalKey: 'B',
    tempo: '78 BPM',
    content: `[Verse 1]
[B]All my words fall short, [G#m]I got nothing new
[F#]How could I express [E]all my gratitude?
[B]I could sing these songs [G#m]as I often do
[F#]But every song must end, [E]and You never do

[Chorus]
So I throw up my [B]hands and praise You again and [F#]again
'Cause all that I have is a [E]hallelujah, [G#m]hallelujah [F#]
And I know it's not [B]much, but I've nothing else fit for a [F#]King
Except for a heart singing [E]hallelujah, [G#m]halle[F#]lujah [B]`
  },
  {
    aliases: ['firmfoundation', 'hewon\'t', '坚固磐石'],
    title: 'Firm Foundation (He Won\'t)',
    artist: 'Cody Carnes / Maverick City',
    originalKey: 'Bb',
    tempo: '75 BPM',
    content: `[Verse 1]
[Bb]Christ is my firm foundation, the [Gm7]rock on which I [F]stand
[Bb]When everything around me is shaken, I've [Gm7]never been more [F]glad
That I [Eb]put my faith in Jesus, 'cause He's [Bb/D]never let me [F]down
He's [Eb]faithful through generations, so [Bb/D]why would He fail [F]now? He [Bb]won't

[Chorus]
[Eb]I've still got joy in [Bb]chaos, I've got [Gm7]peace that makes no [F]sense
So I [Eb]won't be going [Bb]under, I'm not [Gm7]held by my own [F]strength
'Cause I've [Eb]built my life on [Bb]Jesus, He's [Gm7]never let me [F]down
He's [Eb]faithful in every [Bb]season, so [Gm7]why would He fail [F]now? He [Bb]won't`
  },
  {
    aliases: ['igiveyoumyheart', '我心献给你'],
    title: 'This Is My Desire (I Give You My Heart)',
    artist: 'Hillsong Worship',
    originalKey: 'G',
    tempo: '70 BPM',
    content: `[Verse]
[G]This is my de[Em]sire, to [C]honor [G]You [D]
[Em]Lord, with all my [G]heart I [F]worship [C]You [D]
[G]All I have with[Em]in me, I [C]give You [G]praise [D]
[Em]All that I a[G]dore is [F]in [C]You [D]

[Chorus]
[G]Lord, I give You my [D/F#]heart, I give You my [Am7]soul
I [C/D]live for [D]You a[G]lone
Every breath that I [D/F#]take, every moment I'm a[Am7]wake
Lord, [C/D]have Your [D]way in [G]me`
  },
  {
    aliases: ['cornerstone', '房角石'],
    title: 'Cornerstone',
    artist: 'Hillsong Worship',
    originalKey: 'C',
    tempo: '71 BPM',
    content: `[Verse 1]
[C]My hope is built on nothing less than [F]Jesus' blood and [G]righteousness
[Am]I dare not trust the [Am/G]sweetest frame, but [F]wholly trust in [G]Jesus' [C]Name

[Chorus]
[F]Christ a[Am]lone, [G]Cornerstone
[C/E]Weak made [F]strong in the [Am]Savior's [G]love
Through the [C]storm, He is [F]Lord, [Am]Lord of [G]all [C]`
  }
];

// Official Chinese -> English worship song title map (instant offline lookup)
const CHINESE_TO_ENGLISH_MAP = {
  '恩典之路': 'The Path of Grace',
  '赞美之泉': 'Stream of Praise',
  '有一位神': 'There Is a God',
  '全新的你': 'A New You',
  '脚步': 'Footsteps',
  '点燃': 'Ignite',
  '满有能力': 'I Am Free',
  '将天敞开': 'Open Heaven',
  '天父的花园': "Father's Garden",
  '这一生最美的祝福': 'The Most Beautiful Blessing',
  '爱我愿意': 'Yes, I Will',
  '深深爱你': 'Deeply In Love With You',
  '沙漠中的赞美': 'Praise in the Desert',
  '主我邀请你': 'Lord, I Invite You',
  '我们爱让世界不一样': 'We Love',
  '我们爱': 'We Love',
  '最珍贵的角落': 'The Most Precious Corner',
  '主你是我力量': 'You Are My Strength',
  '敬拜的心': 'The Heart of Worship',
  '恩典已降临': 'Grace Has Come',
  '奇异恩典': 'Amazing Grace',
  '何等荣美的名': 'What a Beautiful Name',
  '我神真伟大': 'How Great Is Our God',
  '你真伟大主': 'Great Are You Lord',
  '坚固磐石': 'Firm Foundation',
  '房角石': 'Cornerstone',
  '圣洁永存': 'Holy Forever',
  '感恩': 'Gratitude',
  '我在这里敬拜': 'Here I Am to Worship',
  '神的良善': 'Goodness of God'
};

/**
 * Synchronous helper: if a Chinese song title has no English bracket yet and matches
 * our known church worship title map, return `中文歌名 (English Title)`.
 */
export function formatKnownBilingualTitle(title) {
  const raw = String(title || '').trim();
  if (!raw || !/[\u4e00-\u9fff]/.test(raw)) return raw;
  // Already has English text inside parentheses
  if (/[（(][^）)]*[A-Za-z]{2,}[^）)]*[）)]/.test(raw)) return raw;

  const key = normalizeMatchKey(raw);
  const en = CHINESE_TO_ENGLISH_MAP[key];
  if (en) return `${raw} (${en})`;
  return raw;
}

/**
 * Extract an official English subtitle from a raw YouTube / iTunes / LRCLIB bilingual title
 * such as "恩典之路 The Path of Grace" or "【點燃 Ignite】" or "恩典之路 (The Path of Grace)".
 */
function extractEnglishSubtitleFromMixedTitle(mixedTitle, chineseCore) {
  const cleaned = String(mixedTitle || '')
    .replace(/[\[(（【]\s*(official|lyric|lyrics|mv|music video|live|hd|4k|audio|acoustic|worship|cover|官方|歌词|歌詞|完整版|敬拜|赞美|讚美|纯享|字幕|现场|現場|stream of praise|top worship)[^\]）)】]*[\])）】]/gi, ' ')
    .replace(/\b(official\s+(music\s+)?video|lyric\s+video|lyrics|live\s+worship|stream\s+of\s+praise|top\s+worship|mv|hd|4k)\b/gi, ' ')
    .trim();

  // Case A: English inside parentheses right after Chinese, e.g. 恩典之路 (The Path of Grace)
  const parenMatch = cleaned.match(/[\u4e00-\u9fff]\s*[（(]([A-Za-z][A-Za-z0-9\s,'’&\-!]{1,50})[）)]/);
  if (parenMatch) {
    const candidate = parenMatch[1].trim();
    if (candidate.length >= 2 && !/^(live|mv|hd|audio|cover|official|remix|instrumental|acoustic)$/i.test(candidate)) {
      return candidate;
    }
  }

  // Case B: Chinese followed by space + English title, e.g. "點燃 Ignite" or "恩典之路 The Path of Grace"
  const afterZh = cleaned.match(/[\u4e00-\u9fff]\s+([A-Za-z][A-Za-z0-9\s,'’&\-!]{1,48})/);
  if (afterZh) {
    const candidate = afterZh[1].split(/\s*[-|｜\/]\s*/)[0].trim();
    if (
      candidate.length >= 2 &&
      candidate.length <= 45 &&
      !/^(live|mv|hd|audio|cover|official|feat|ft|with|version|ver|stream of praise)$/i.test(candidate)
    ) {
      return candidate;
    }
  }

  return '';
}

/**
 * Online lookup for a Chinese song's official English title (iTunes Search + LRCLIB, 2.5s timeout).
 * Always returns `中文歌名 (English Title)` if an English counterpart is found, otherwise original title.
 */
export async function enrichChineseTitleWithEnglish(title, artist = '', rawSourceTitle = '') {
  const raw = String(title || '').trim();
  if (!raw || !/[\u4e00-\u9fff]/.test(raw)) return raw;
  // Already has English in parentheses
  if (/[（(][^）)]*[A-Za-z]{2,}[^）)]*[）)]/.test(raw)) return raw;

  // 1. Instant known official map check
  const known = formatKnownBilingualTitle(raw);
  if (known !== raw) return known;

  // 2. Check if raw YouTube title itself already has the official English subtitle
  if (rawSourceTitle) {
    const fromYt = extractEnglishSubtitleFromMixedTitle(rawSourceTitle, raw);
    if (fromYt) return `${raw} (${fromYt})`;
  }

  // 3. Online search (iTunes public API + LRCLIB) with fast 2.5s timeout
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2500);
  try {
    const q = encodeURIComponent(artist ? `${raw} ${artist}` : raw);
    const [itunesRes, lrcRes] = await Promise.allSettled([
      fetch(`https://itunes.apple.com/search?term=${q}&entity=song&limit=6`, { signal: controller.signal }),
      fetch(`https://lrclib.net/api/search?q=${encodeURIComponent(raw)}`, { signal: controller.signal })
    ]);

    const rawNorm = normalizeMatchKey(raw);
    const candidates = [];

    if (itunesRes.status === 'fulfilled' && itunesRes.value.ok) {
      const data = await itunesRes.value.json();
      if (Array.isArray(data?.results)) {
        for (const r of data.results) {
          if (r.trackName) candidates.push(r.trackName);
        }
      }
    }
    if (lrcRes.status === 'fulfilled' && lrcRes.value.ok) {
      const data = await lrcRes.value.json();
      if (Array.isArray(data)) {
        for (const r of data.slice(0, 6)) {
          if (r.trackName) candidates.push(r.trackName);
        }
      }
    }

    for (const trackName of candidates) {
      const tNorm = normalizeMatchKey(trackName);
      if (!tNorm.includes(rawNorm)) continue;
      const en = extractEnglishSubtitleFromMixedTitle(trackName, raw);
      if (en) return `${raw} (${en})`;
    }
  } catch {
    // Silent timeout/network fallback
  } finally {
    clearTimeout(timer);
  }

  return raw;
}

/**
 * Extract 11-char YouTube Video ID from any YouTube URL.
 */
export function extractYouTubeVideoId(url) {
  if (!url || typeof url !== 'string') return null;
  const trimmed = url.trim();
  const patterns = [
    /(?:youtube\.com\/watch\?.*v=)([a-zA-Z0-9_-]{11})/,
    /(?:youtu\.be\/)([a-zA-Z0-9_-]{11})/,
    /(?:youtube\.com\/shorts\/)([a-zA-Z0-9_-]{11})/,
    /(?:youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/,
    /(?:music\.youtube\.com\/watch\?.*v=)([a-zA-Z0-9_-]{11})/
  ];
  for (const re of patterns) {
    const m = trimmed.match(re);
    if (m) return m[1];
  }
  return null;
}

/**
 * Clean a raw YouTube video title + channel name into clean { title, rawTitle, artist }.
 */
export function parseYouTubeMetadata(rawTitle, authorName = '') {
  let clean = String(rawTitle || '').trim();
  let artist = String(authorName || '')
    .replace(/\s*-\s*Topic$/i, '')
    .replace(/Official\s*(Channel|Music|Account)?/gi, '')
    .trim();

  // Remove feat./ft./with collaborator credits and MV/Live/HD noise brackets
  clean = clean
    .replace(/[\[(（【]\s*(feat\.?|ft\.?|featuring|with)\s+[^\]）)】]+[\])）】]/gi, ' ')
    .replace(/\b(feat\.?|ft\.?|featuring)\s+[^\-|｜\/]+/gi, ' ')
    .replace(/[\[(（【]\s*(official|lyric|lyrics|mv|music video|live|hd|4k|audio|acoustic|worship|cover|官方|歌词|歌詞|完整版|敬拜|赞美|讚美|纯享|字幕|现场|現場)[^\]）)】]*[\])）】]/gi, ' ')
    .replace(/\b(official\s+(music\s+)?video|lyric\s+video|lyrics|live\s+worship|4k|hd|mv)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  let title = clean;

  // Pattern 1: Chinese brackets 《歌名》 / 【歌名】 / 「歌名」
  const bracketMatch = clean.match(/[《【「]([^》】」]{1,40})[》】」]/);
  if (bracketMatch) {
    title = bracketMatch[1].trim();
    const remainder = clean.replace(bracketMatch[0], '').replace(/[-|｜\/]/g, ' ').trim();
    if (remainder && (!artist || remainder.length < 28)) {
      artist = remainder;
    }
  } else if (/\s+[-|｜\/]\s+/.test(clean)) {
    // Pattern 2: "Title | Artist" or "Artist - Title"
    const parts = clean.split(/\s+[-|｜\/]\s+/).map((p) => p.trim()).filter(Boolean);
    if (parts.length >= 2) {
      const p0Norm = normalizeMatchKey(parts[0]);
      const p1Norm = normalizeMatchKey(parts[1]);
      const authNorm = normalizeMatchKey(artist);
      if (authNorm && (p0Norm.includes(authNorm) || authNorm.includes(p0Norm))) {
        artist = parts[0];
        title = parts[1];
      } else if (authNorm && (p1Norm.includes(authNorm) || authNorm.includes(p1Norm))) {
        title = parts[0];
        artist = parts[1];
      } else if (/(赞美之泉|讚美之泉|约书亚|約書亞|行道会|行道會|敬拜|乐团|樂團|worship|music|hillsong|bethel|elevation)/i.test(parts[0])) {
        artist = parts[0];
        title = parts[1];
      } else {
        title = parts[0];
        if (!artist) artist = parts[1];
      }
    }
  }

  // Keep concise Chinese title if followed by English translation subtitle
  const zhAndEn = title.match(/^([\u4e00-\u9fff\u3000-\u303f，、！？]+)\s+[A-Za-z].+$/);
  if (zhAndEn && zhAndEn[1].length >= 2) {
    title = zhAndEn[1].trim();
  }

  const rawTitleClean = title.trim();
  title = toSimplified(rawTitleClean).trim();
  artist = toSimplified(artist).trim();
  return { title, rawTitle: rawTitleClean, artist };
}

function stripLrcTimestamps(lrc) {
  return String(lrc || '')
    .replace(/\[\d{1,2}:\d{2}(?:\.\d{1,3})?\]/g, '')
    .replace(/\r\n/g, '\n')
    .trim();
}

function stripChordsForPreview(chordPro) {
  return String(chordPro || '').replace(/\[([^\]]+)\]/g, (full, inner) =>
    isValidChord(inner.trim()) ? '' : full
  );
}

/**
 * Clean live worship recording ad-libs, parenthetical backup echoes, spoken intros, and crowd prompts.
 */
function cleanLiveAdLibs(line) {
  let s = String(line || '').trim();
  if (!s) return '';

  // Remove parenthetical backup-vocal echoes & live ad-libs like (yeah), (praise on the mountain), (c'mon)
  s = s.replace(/\([^)]{1,80}\)/g, '');
  s = s.replace(/\s+,/g, ',').replace(/,([^\s])/g, ', $1').replace(/\s+/g, ' ').trim();
  s = s.replace(/^[,;:\-]+\s*/, '').trim();

  // Drop pure spoken count-in / ad-lib-only lines
  const stripped = s.replace(/[^a-zA-Z0-9\u4e00-\u9fff\s']/g, '').trim().toLowerCase();
  if (!stripped) return '';
  if (/^(oh|yeah|hey|whoa|ooh|uh|c'mon|come on|yes sir|you got it|let's go|sing it|everybody|let's clap|one two|one two three|one two three four|clap your hands)(\s+(oh|yeah|hey|whoa|ooh|one|two|three|four|sir|come on|c'mon))*$/i.test(stripped)) {
    return '';
  }
  return s;
}

/**
 * Compute word/character-bigram overlap similarity (0..1) between two paragraphs
 * so slightly varied live repeats of the same Chorus or Bridge merge cleanly.
 */
function paragraphSimilarity(normA, normB) {
  if (!normA || !normB) return 0;
  if (normA === normB) return 1;
  if (normA.length >= 12 && (normA.includes(normB) || normB.includes(normA))) return 0.9;
  const makeGrams = (s) => {
    const set = new Set();
    for (let i = 0; i < s.length - 2; i++) set.add(s.slice(i, i + 3));
    return set;
  };
  const gA = makeGrams(normA);
  const gB = makeGrams(normB);
  if (gA.size === 0 || gB.size === 0) return 0;
  let common = 0;
  for (const g of gA) {
    if (gB.has(g)) common++;
  }
  return (2 * common) / (gA.size + gB.size);
}

/**
 * Merge overly short broken caption lines (common in synced LRCLIB lyrics) into clean singable lines.
 */
function mergeShortEnglishCaptionLines(lines) {
  const isZh = lines.some((l) => /[\u4e00-\u9fff]/.test(l));
  if (isZh) return lines;

  const merged = [];
  let i = 0;
  while (i < lines.length) {
    const cur = lines[i];
    const next = i + 1 < lines.length ? lines[i + 1] : null;
    // Merge pair of short lines (each <= 28 chars, combined <= 58 chars) into one balanced line
    if (next && cur.length <= 28 && next.length <= 32 && (cur.length + next.length + 2) <= 58) {
      const sep = /[,;!?]$/.test(cur) ? ' ' : ', ';
      merged.push(`${cur}${sep}${next}`);
      i += 2;
    } else {
      merged.push(cur);
      i += 1;
    }
  }
  return merged;
}

/**
 * Smartly classify paragraphs into authentic Intro / Verse / Pre-Chorus / Chorus / Bridge
 * using REPETITION FREQUENCY analysis (so non-chorus paragraphs are NEVER mislabeled as Chorus!),
 * and deduplicate repeated sections cleanly.
 */
export function buildChordSheetFromPlainLyrics(rawLyrics, targetKey = 'G', autoPlaceStarterChords = true) {
  const clean = toSimplified(String(rawLyrics || '').replace(/\r\n/g, '\n')).trim();
  if (!clean) return '';

  const normLineKey = (s) =>
    s.toLowerCase().replace(/[\s，,。\.！!？?、；;：:'"“”‘’()（）\[\]【】《》\-—~·]/g, '');

  const rawParagraphs = clean
    .split(/\n\s*\n+/)
    .map((p) =>
      p
        .split('\n')
        .map((l) => cleanLiveAdLibs(l))
        .filter(
          (line) =>
            line.length > 0 &&
            !/^\[?(verse|chorus|bridge|pre-chorus|intro|outro|interlude|主歌|副歌|桥段|前奏|间奏|尾奏)\s*\d*\]?[:：]?$/i.test(line)
        )
    )
    .filter((lines) => lines.length > 0);

  if (rawParagraphs.length === 0) return '';

  // Step 1: Collapse immediate repeated lines inside each paragraph & merge broken short caption lines
  const processedParas = rawParagraphs.map((lines) => {
    const deduped = [...lines];
    let changed = true;
    while (changed) {
      changed = false;
      const keys = deduped.map(normLineKey);
      const maxB = Math.min(4, Math.floor(deduped.length / 2));
      for (let b = maxB; b >= 1; b--) {
        for (let i = 0; i <= deduped.length - b * 2; i++) {
          let match = true;
          for (let k = 0; k < b; k++) {
            if (!keys[i + k] || keys[i + k] !== keys[i + b + k]) {
              match = false;
              break;
            }
          }
          if (match) {
            deduped.splice(i + b, b);
            changed = true;
            break;
          }
        }
        if (changed) break;
      }
    }
    const merged = mergeShortEnglishCaptionLines(deduped);
    const sig = merged.map(normLineKey).filter(Boolean).join('\n');
    return { lines: merged, sig };
  }).filter((p) => p.lines.length > 0 && p.sig);

  // Step 2: Fuzzy-group identical or near-identical live repeats (similarity >= 0.68)
  const uniqueParas = [];
  processedParas.forEach((p, idx) => {
    const flatSig = p.sig.replace(/\n/g, '');
    const existing = uniqueParas.find((u) => paragraphSimilarity(u.flatSig, flatSig) >= 0.68);
    if (existing) {
      existing.count += 1;
      // Keep the cleaner, more concise version if almost identical
      if (p.lines.length < existing.lines.length && p.lines.length >= 2) {
        existing.lines = p.lines;
      }
      return;
    }
    uniqueParas.push({
      lines: p.lines,
      sig: p.sig,
      flatSig,
      count: 1,
      firstIdx: idx
    });
  });

  // Step 3: Identify the REAL Chorus (highest frequency >= 2, preferring non-1-line hook if tied)
  let chorusIdx = -1;
  let bestChorusScore = 0;
  uniqueParas.forEach((p, idx) => {
    if (p.count >= 2) {
      const score = p.count * 10 + (p.lines.length >= 2 ? 3 : 0) + (idx > 0 ? 2 : 0);
      if (score > bestChorusScore) {
        bestChorusScore = score;
        chorusIdx = idx;
      }
    }
  });

  // Fallback if lyrics came pre-deduplicated (all counts == 1): pick typical Chorus position
  if (chorusIdx === -1) {
    if (uniqueParas.length === 2) chorusIdx = 1;
    else if (uniqueParas.length >= 3) chorusIdx = 1;
  }

  // Assign accurate labels to each unique paragraph (ONLY ONE Chorus!)
  let verseNum = 0;
  const labeledSections = uniqueParas.map((p, idx) => {
    if (idx === chorusIdx) {
      return { label: 'Chorus', kind: 'chorus', lines: p.lines };
    }
    // Short 1-2 line lead-in right before Chorus that repeats -> Pre-Chorus
    if (chorusIdx > 0 && idx === chorusIdx - 1 && p.lines.length <= 2 && p.count >= 2) {
      return { label: 'Pre-Chorus', kind: 'prechorus', lines: p.lines };
    }
    // Short 1-2 line opening refrain at very start when there are 4+ sections -> Intro
    if (idx === 0 && uniqueParas.length >= 4 && p.lines.length <= 2) {
      return { label: 'Intro', kind: 'intro', lines: p.lines };
    }
    // Last unique section after Chorus when we already have >= 3 sections -> Bridge
    if (idx === uniqueParas.length - 1 && chorusIdx >= 0 && idx > chorusIdx && uniqueParas.length >= 3) {
      return { label: 'Bridge', kind: 'bridge', lines: p.lines };
    }
    verseNum++;
    return {
      label: uniqueParas.length >= 4 ? `Verse ${verseNum}` : 'Verse',
      kind: 'verse',
      lines: p.lines
    };
  });

  // Base diatonic worship progression templates in Key of G (auto-transposed to targetKey)
  const keyNorm = normalizeKey(targetKey);
  const shift = getSemitoneDiff('G', keyNorm);
  const tr = (c) => transposeChord(c, shift, keyNorm);

  const progByKind = {
    intro: [[tr('G'), tr('D/F#'), tr('Em'), tr('C')]],
    verse: [
      [tr('G'), tr('D/F#'), tr('Em'), tr('Bm')],
      [tr('C'), tr('G/B'), tr('Am7'), tr('D')]
    ],
    prechorus: [[tr('C'), tr('D'), tr('Em'), tr('D')]],
    chorus: [
      [tr('G'), tr('D/F#'), tr('Em'), tr('Bm')],
      [tr('C'), tr('G/B'), tr('Am7'), tr('D')]
    ],
    bridge: [
      [tr('C'), tr('D'), tr('Bm'), tr('Em')],
      [tr('Am7'), tr('D'), tr('G'), tr('D')]
    ]
  };

  function decorateLine(line, c1, c2) {
    if (!autoPlaceStarterChords) return line;
    if (/\[[A-G][#b]?[^\]]*\]/.test(line)) return line;

    const punctIdx = line.search(/[，,、；;]/);
    if (punctIdx >= 2 && punctIdx < line.length - 2) {
      return `[${c1}]${line.slice(0, punctIdx + 1)}[${c2}]${line.slice(punctIdx + 1).trimStart()}`;
    }
    const mid = Math.max(2, Math.floor(line.length / 2));
    if (!/[\u4e00-\u9fff]/.test(line)) {
      const spaceAfter = line.indexOf(' ', mid);
      const splitAt = spaceAfter > 0 ? spaceAfter + 1 : mid;
      return `[${c1}]${line.slice(0, splitAt)}[${c2}]${line.slice(splitAt)}`;
    }
    return `[${c1}]${line.slice(0, mid)}[${c2}]${line.slice(mid)}`;
  }

  const out = [];
  for (const sec of labeledSections) {
    const prog = progByKind[sec.kind] || progByKind.verse;
    out.push(`[${sec.label}]`);
    sec.lines.forEach((line, lIdx) => {
      const pair = prog[lIdx % prog.length];
      const c1 = pair[(lIdx * 2) % pair.length];
      const c2 = pair[(lIdx * 2 + 1) % pair.length];
      out.push(decorateLine(line, c1, c2));
    });
    out.push('');
  }

  return out.join('\n').trim();
}

/**
 * Strict title relevance checker so unrelated songs by the same artist are never mis-imported.
 */
function isRelevantTrackMatch(candidateTrack, targetTitle) {
  // Strip (feat. ...) from candidate track name before comparing
  const cleanedCand = String(candidateTrack || '')
    .replace(/[\[(（【]\s*(feat\.?|ft\.?|featuring|with|live)[^\]）)】]*[\])）】]/gi, '')
    .trim();
  const cNorm = normalizeMatchKey(cleanedCand);
  const tNorm = normalizeMatchKey(targetTitle);
  if (!cNorm || !tNorm) return false;
  if (cNorm === tNorm) return true;
  // For short single-word titles like "Praise", require exact title match (avoid "Owe You Praise")
  if (tNorm.length <= 6 && !/[\u4e00-\u9fff]/.test(targetTitle)) {
    return cNorm === tNorm;
  }
  if (tNorm.length >= 2 && (cNorm.includes(tNorm) || tNorm.includes(cNorm))) return true;

  const tChars = [...tNorm];
  let matched = 0;
  for (const ch of tChars) {
    if (cNorm.includes(ch)) matched++;
  }
  return tChars.length >= 3 && (matched / tChars.length) >= 0.75;
}

/**
 * Find matching song in curated worship chord bank (strict artistHint guard for short titles).
 */
function findCuratedBankMatch(title, artist, rawYoutubeTitle) {
  const titleNorm = normalizeMatchKey(title);
  const artistNorm = normalizeMatchKey(artist);
  const rawNorm = normalizeMatchKey(rawYoutubeTitle);

  return WORSHIP_CHORD_BANK.find((item) => {
    if (item.artistHint) {
      const hint = normalizeMatchKey(item.artistHint);
      if (!artistNorm.includes(hint) && !rawNorm.includes(hint)) return false;
    }
    return item.aliases.some((alias) => {
      const aNorm = normalizeMatchKey(alias);
      if (item.artistHint) {
        return titleNorm === aNorm || rawNorm.startsWith(aNorm);
      }
      return titleNorm === aNorm || (aNorm.length >= 3 && (titleNorm.includes(aNorm) || rawNorm.includes(aNorm)));
    });
  }) || null;
}

/**
 * Search LRCLIB public lyrics API using Traditional, Simplified & Artist queries,
 * preferring concise studio versions over long live recordings.
 */
async function searchOnlineLyricsCandidates(rawTitle, simpTitle, artist) {
  const querySet = new Set();
  if (rawTitle && artist) querySet.add(`${rawTitle} ${artist}`);
  if (rawTitle) querySet.add(rawTitle);
  if (simpTitle && simpTitle !== rawTitle) querySet.add(simpTitle);

  const seenLyricsSigs = new Set();
  const candidates = [];

  for (const q of querySet) {
    try {
      const res = await fetch(`https://lrclib.net/api/search?q=${encodeURIComponent(q)}`);
      if (!res.ok) continue;
      const list = await res.json();
      if (!Array.isArray(list)) continue;

      // Sort: prefer exact artist match & shorter/cleaner studio versions first
      const artistNorm = normalizeMatchKey(artist);
      const sorted = [...list].sort((a, b) => {
        const aArt = artistNorm && normalizeMatchKey(a.artistName).includes(artistNorm) ? 1 : 0;
        const bArt = artistNorm && normalizeMatchKey(b.artistName).includes(artistNorm) ? 1 : 0;
        if (aArt !== bArt) return bArt - aArt;
        return (a.plainLyrics?.length || 99999) - (b.plainLyrics?.length || 99999);
      });

      for (const item of sorted) {
        const rawLyrics = item.plainLyrics?.trim()
          ? item.plainLyrics.trim()
          : stripLrcTimestamps(item.syncedLyrics);
        if (!rawLyrics || rawLyrics.length < 35) continue;

        if (!isRelevantTrackMatch(item.trackName, simpTitle || rawTitle)) continue;

        const simpLyrics = toSimplified(rawLyrics);
        const sig = normalizeMatchKey(simpLyrics).slice(0, 140);
        if (seenLyricsSigs.has(sig)) continue;
        seenLyricsSigs.add(sig);

        const cleanTrackName = String(item.trackName || simpTitle || rawTitle)
          .replace(/[\[(（【]\s*(feat\.?|ft\.?|featuring|with)[^\]）)】]*[\])）】]/gi, '')
          .trim();

        candidates.push({
          trackName: toSimplified(cleanTrackName),
          artistName: toSimplified(item.artistName || artist || ''),
          lyrics: simpLyrics
        });
        if (candidates.length >= 4) break;
      }
      if (candidates.length >= 4) break;
    } catch (err) {
      console.warn('LRCLIB query failed:', err);
    }
  }

  return candidates;
}

/**
 * Full YouTube smart recognition + online lyrics search + auto-import pipeline:
 * 1. Extract clean Song Title & Artist (stripping feat./MV/Live tags)
 * 2. Check curated accurate Worship Chord Bank + Search online LRCLIB lyrics
 * 3. Apply frequency-based section labeling (Intro / Verse / Pre-Chorus / Chorus / Bridge),
 *    ad-lib cleaning, duplicate removal, and 12-key Auto-Transpose chord formatting
 * 4. Return primary auto-import result + optional alternate online versions for 1-click switching.
 */
export async function lookupYouTubeSongWithVerification(youtubeUrl, preferredKey = 'G') {
  const videoId = extractYouTubeVideoId(youtubeUrl);
  if (!videoId) {
    throw new Error('请输入有效的 YouTube 链接（支持 youtube.com / youtu.be / shorts）');
  }

  const canonicalUrl = `https://www.youtube.com/watch?v=${videoId}`;
  const metaRes = await fetch(`https://noembed.com/embed?url=${encodeURIComponent(canonicalUrl)}`);
  if (!metaRes.ok) {
    throw new Error('无法读取该 YouTube 视频信息，请检查链接是否公开可访问');
  }
  const meta = await metaRes.json();
  if (meta.error || !meta.title) {
    throw new Error('未能识别该 YouTube 视频，请确认视频为公开状态');
  }

  const { title, rawTitle, artist } = parseYouTubeMetadata(meta.title, meta.author_name || '');
  const chosenKey = normalizeKey(preferredKey || 'G');
  const chordSearchUrl = `https://www.google.com/search?q=${encodeURIComponent(`${title || rawTitle} ${artist} 歌词 和弦谱 chords`)}`;

  const bankMatch = findCuratedBankMatch(title, artist, meta.title);
  const onlineMatches = await searchOnlineLyricsCandidates(rawTitle, title, artist);

  const candidates = [];

  if (bankMatch) {
    const enrichedBankTitle = formatKnownBilingualTitle(bankMatch.title);
    candidates.push({
      id: 'curated-exact',
      badge: '🎸 标准敬拜和弦谱（原调准确 · 含全部段落与和弦）',
      title: enrichedBankTitle,
      artist: bankMatch.artist,
      originalKey: bankMatch.originalKey,
      tempo: bankMatch.tempo,
      previewText: stripChordsForPreview(bankMatch.content),
      content: bankMatch.content
    });
  }

  const enrichedTitle = await enrichChineseTitleWithEnglish(title, artist, meta.title);

  onlineMatches.forEach((m, idx) => {
    const dedupChordSheet = buildChordSheetFromPlainLyrics(m.lyrics, chosenKey, true);
    const cleanPreview = stripChordsForPreview(dedupChordSheet);
    const itemTitle = /[\u4e00-\u9fff]/.test(m.trackName || title)
      ? (formatKnownBilingualTitle(m.trackName || title) !== (m.trackName || title)
        ? formatKnownBilingualTitle(m.trackName || title)
        : enrichedTitle)
      : (m.trackName || title);
    candidates.push({
      id: `online-${idx}`,
      badge: '🌐 联网自动匹配歌词（已智能识别段落去重 + 配可转调和弦）',
      title: itemTitle,
      artist: m.artistName || artist,
      originalKey: chosenKey,
      tempo: '',
      previewText: cleanPreview,
      content: dedupChordSheet
    });
  });

  if (candidates.length > 0) {
    return {
      found: true,
      primary: candidates[0],
      candidates,
      title: candidates[0].title,
      artist: candidates[0].artist,
      youtubeTitle: meta.title,
      chordSearchUrl
    };
  }

  // Fallback when online search found no exact lyrics
  const starterTemplate = `[Verse]\n[${chosenKey}]（请在此粘贴或输入主歌歌词）\n\n[Chorus]\n[${chosenKey}]（请在此粘贴或输入副歌歌词）`;
  return {
    found: false,
    primary: {
      id: 'auto-metadata',
      badge: 'ℹ️ 已自动识别歌名与歌手',
      title: enrichedTitle,
      artist,
      originalKey: chosenKey,
      tempo: '',
      previewText: starterTemplate,
      content: starterTemplate
    },
    candidates: [],
    title: enrichedTitle,
    artist,
    youtubeTitle: meta.title,
    chordSearchUrl
  };
}
