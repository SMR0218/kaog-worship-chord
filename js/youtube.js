// YouTube Link Smart Song Recognition + Online Lyrics Lookup (LRCLIB) + Smart Structure & Chord Importer
// Fixes: strips (feat. ...), removes live crowd ad-libs, detects real Chorus via frequency analysis,
// deduplicates repeated sections cleanly, and auto-imports ready for all 12-key Auto Transpose.

import { transposeChord, normalizeKey, getSemitoneDiff, isValidChord } from './transpose.js';

// Comprehensive Traditional -> Simplified character mapping for worship lyrics & title normalization
const TRAD_TO_SIMP = {
  '讚':'赞','點':'点','腳':'脚','愛':'爱','祢':'你','禰':'你','袮':'你','祂':'他','開':'开','滿':'满',
  '園':'园','願':'愿','這':'这','國':'国','來':'来','們':'们','裡':'里','裏':'里','為':'为','讓':'让',
  '會':'会','與':'与','從':'从','無':'无','當':'当','經':'经','過':'过','對':'对','樣':'样','見':'见',
  '聽':'听','說':'说','誰':'谁','請':'请','謝':'谢','榮':'荣','靈':'灵','聖':'圣','應':'应','許':'许',
  '離':'离','棄':'弃','傷':'伤','淚':'泪','擁':'拥','飛':'飞','躍':'跃','興':'兴','響':'响','聲':'声',
  '禱':'祷','彎':'弯','頭':'头','華':'华','實':'实','現':'现','變':'变','萬':'万','寶':'宝','貴':'贵',
  '歡':'欢','樂':'乐','頌':'颂','穌':'稣','亞':'亚','團':'团','詩':'诗','獻':'献','壇':'坛','潔':'洁',
  '淨':'净','釋':'释','醫':'医','溫':'温','軟':'软','權':'权','審':'审','惡':'恶','貼':'贴','陰':'阴',
  '靜':'静','曠':'旷','尋':'寻','牽':'牵','處':'处','傾':'倾','燼':'烬','燒':'烧','煉':'炼','顯':'显',
  '風':'风','體':'体','雙':'双','遠':'远','義':'义','獨':'独','認':'认','識':'识','緊':'紧','帶':'带',
  '著':'着','顧':'顾','嗎':'吗','麼':'么','跡':'迹','蹟':'迹','異':'异','陽':'阳','輕':'轻','勝':'胜',
  '豐':'丰','賜':'赐','歸':'归','堅':'坚','強':'强','壯':'壮','膽':'胆','懼':'惧','復':'复','甦':'苏',
  '揚':'扬','動':'动','觸':'触','約':'约','門':'门','問':'问','間':'间','關':'关','難':'难','雲':'云',
  '電':'电','顏':'颜','長':'长','閃':'闪','閉':'闭','聞':'闻','隊':'队','際':'际','陸':'陆','險':'险',
  '隨':'随','隱':'隐','隻':'只','雜':'杂','順':'顺','須':'须','預':'预','領':'领','題':'题','類':'类',
  '書':'书','畫':'画','轉':'转','輝':'辉','進':'进','連':'连','達':'达','遙':'遥','還':'还','邊':'边',
  '鄉':'乡','鄰':'邻','糧':'粮','臺':'台','眾':'众','傳':'传','廣':'广','學':'学','終':'终','於':'于',
  '備':'备','齊':'齐','舉':'举','發':'发','戰':'战','絕':'绝','確':'确','恆':'恒','寬':'宽','饒':'饶',
  '澆':'浇','湧':'涌','鷹':'鹰','騰':'腾','蔭':'荫','稱':'称','號':'号','徹':'彻','莊':'庄','夠':'够',
  '極':'极','窮':'穷','測':'测','貝':'贝','兒':'儿','軀':'躯','創':'创','贖':'赎','擺':'摆','給':'给',
  '純':'纯','歷':'历','總':'总','結':'结','準':'准','猶':'犹','壓':'压','擄':'掳','乾':'干','護':'护',
  '衛':'卫','導':'导','懷':'怀','親':'亲','單':'单','專':'专','盡':'尽','謙':'谦','氣':'气','脈':'脉',
  '韻':'韵','種':'种','歲':'岁','時':'时','後':'后','燦':'灿','爛':'烂','樹':'树','鳥':'鸟','彌':'弥',
  '敵':'敌','攪':'搅','擾':'扰','揀':'拣','選':'选','闊':'阔','憂':'忧','慮':'虑','掙':'挣','紮':'扎',
  '脫':'脱','鎖':'锁','鏈':'链','縛':'缚','綁':'绑','睜':'睁','張':'张','蓋':'盖','攔':'拦','擋':'挡',
  '禦':'御','鋒':'锋','銳':'锐','劍':'剑','鎧':'铠','裝':'装','彈':'弹','巔':'巅','嶺':'岭','峽':'峡',
  '淵':'渊','濤':'涛','漲':'涨','匯':'汇','滌':'涤','灑':'洒','潑':'泼','潤':'润','養':'养','綻':'绽',
  '霧':'雾','熱':'热','熾':'炽','爐':'炉','錘':'锤','鑄':'铸','寫':'写','記':'记','錄':'录','銘':'铭',
  '覺':'觉','曉':'晓','誠':'诚','懇':'恳','勞':'劳','嘆':'叹','喚':'唤','訴':'诉','講':'讲','談':'谈',
  '論':'论','證':'证','佈':'布','誇':'夸','獎':'奖','報':'报','債':'债','憐':'怜','憫':'悯','別':'别',
  '塵':'尘','礫':'砾','巖':'岩','礎':'础','濱':'滨','島':'岛','嶼':'屿','澗':'涧','澤':'泽','濘':'泞',
  '窪':'洼','岡':'冈','巒':'峦','窩':'窝','蒼':'苍','藍':'蓝','綠':'绿','黃':'黄','銀':'银','銅':'铜',
  '鐵':'铁','錫':'锡','鉛':'铅','鋼':'钢','鑽':'钻','瑪':'玛','瑩':'莹','爍':'烁','轟':'轰','鳴':'鸣',
  '搖':'摇','謐':'谧','寧':'宁','詳':'详','諧':'谐','併':'并','聯':'联','繫':'系','續':'续','飄':'飘',
  '蕩':'荡','繞':'绕','環':'环','圍':'围','摟':'搂','納':'纳','儲':'储','棲':'栖','穩':'稳','賴':'赖',
  '憑':'凭','藉':'借','矚':'瞩','視':'视','觀':'观','鑑':'鉴','辨':'辨','瞭':'了','驗':'验','嘗':'尝',
  '試':'试','覓':'觅','獲':'获','贏':'赢','奪':'夺','搶':'抢','佔':'占','屬':'属','託':'托','囑':'嘱',
  '誡':'诫','訓':'训','誨':'诲','攜':'携','趕':'赶','馳':'驰','邁':'迈','臨':'临','墜':'坠','瀉':'泻',
  '圓':'圆','驚':'惊','駭':'骇','亂':'乱','紛':'纷','煩':'烦','惱':'恼','悶':'闷','鬱':'郁','鬆':'松',
  '暢':'畅','悅':'悦','慶':'庆','賀':'贺','標':'标','則':'则','規':'规','範':'范','態':'态','狀':'状',
  '況':'况','勢':'势','詞':'词','節':'节','調':'调','謠':'谣','詠':'咏','誦':'诵','謳':'讴','緣':'缘',
  '並':'并','卻':'却','雖':'虽','設':'设','縱':'纵','纔':'才','剛':'刚','將':'将','該':'该','暫':'暂',
  '驟':'骤','漸':'渐','緩':'缓','遲':'迟','晝':'昼','紀':'纪','載':'载','斷':'断','偉':'伟','奮':'奋',
  '敗':'败','雞':'鸡','爭':'争','麗':'丽','沒':'没','餘':'余','價':'价','誕':'诞','擇':'择','涼':'凉',
  '鮮':'鲜','紅':'红','夢':'梦','捨':'舍','個':'个','話':'话','燈':'灯','幫':'帮','嗎':'吗','誰':'谁',
  '點':'点','淚':'泪','線':'线','編':'编','織':'织','繼':'继','絕':'绝','經':'经','給':'给','維':'维',
  '細':'细','約':'约','紅':'红','納':'纳','純':'纯','紙':'纸','級':'级','紛':'纷','素':'素','索':'索',
  '緊':'紧','紫':'紫','累':'累','繁':'繁','繳':'缴','繞':'绕','繪':'绘','繼':'继','繽':'缤','纏':'缠',
  '罪':'罪','置':'置','罰':'罚','罷':'罢','羅':'罗','羈':'羁','羊':'羊','美':'美','羔':'羔','義':'义',
  '群':'群','羨':'羡','羽':'羽','翔':'翔','翹':'翘','翻':'翻','翼':'翼','耀':'耀','老':'老','考':'考',
  '耕':'耕','聖':'圣','聚':'聚','聞':'闻','聯':'联','聰':'聪','聲':'声','職':'职','聽':'听','肅':'肃',
  '肉':'肉','肯':'肯','肩':'肩','育':'育','背':'背','胎':'胎','勝':'胜','能':'能','脈':'脉','腳':'脚',
  '脫':'脱','臉':'脸','膽':'胆','臂':'臂','臟':'脏','臣':'臣','臥':'卧','臨':'临','自':'自','臭':'臭',
  '至':'至','致':'致','臺':'台','與':'与','興':'兴','舉':'举','舊':'旧','舌':'舌','舍':'舍','舒':'舒',
  '舞':'舞','舟':'舟','船':'船','艙':'舱','艦':'舰','良':'良','艱':'艰','色':'色','藝':'艺','節':'节',
  '花':'花','芳':'芳','苦':'苦','若':'若','英':'英','茂':'茂','榮':'荣','華':'华','落':'落','葉':'叶',
  '著':'着','萬':'万','蓋':'盖','蒙':'蒙','蒼':'苍','蘇':'苏','蘋':'苹','蘭':'兰','虎':'虎','處':'处',
  '虛':'虚','號':'号','虧':'亏','蟲':'虫','蝕':'蚀','融':'融','血':'血','行':'行','街':'街','衛':'卫',
  '衝':'冲','衣':'衣','表':'表','衰':'衰','衷':'衷','被':'被','裂':'裂','裝':'装','裡':'里','補':'补',
  '製':'制','複':'复','襲':'袭','西':'西','要':'要','覆':'覆','見':'见','規':'规','視':'视','覺':'觉',
  '覽':'览','親':'亲','觀':'观','角':'角','解':'解','觸':'触','言':'言','計':'计','訊':'讯','討':'讨',
  '訓':'训','託':'托','記':'记','訛':'讹','訪':'访','設':'设','許':'许','訴':'诉','診':'诊','証':'证',
  '評':'评','詞':'词','詢':'询','試':'试','詩':'诗','話':'话','該':'该','詳':'详','誇':'夸','誌':'志',
  '認':'认','誓':'誓','誕':'诞','誘':'诱','語':'语','誠':'诚','誡':'诫','誤':'误','說':'说','誰':'谁',
  '課':'课','調':'调','談':'谈','請':'请','論':'论','諦':'谛','諧':'谐','諭':'谕','諮':'咨','諸':'诸',
  '諾':'诺','謀':'谋','謂':'谓','謝':'谢','謠':'谣','謙':'谦','講':'讲','謹':'谨','證':'证','識':'识',
  '警':'警','譯':'译','議':'议','護':'护','譽':'誉','讀':'读','變':'变','讓':'让','讚':'赞','谷':'谷',
  '豐':'丰','象':'象','豪':'豪','貌':'貌','貝':'贝','貞':'贞','負':'负','財':'财','貢':'贡','貧':'贫',
  '貨':'货','責':'责','貫':'贯','貳':'贰','貴':'贵','貶':'贬','買':'买','貸':'贷','費':'费','貼':'贴',
  '賀':'贺','資':'资','賈':'贾','賊':'贼','賓':'宾','賜':'赐','賞':'赏','賠':'赔','賢':'贤','賣':'卖',
  '賦':'赋','質':'质','賴':'赖','賺':'赚','購':'购','賽':'赛','贊':'赞','贈':'赠','贏':'赢','贖':'赎',
  '赤':'赤','赦':'赦','赫':'赫','走':'走','赴':'赴','起':'起','趁':'趁','超':'超','越':'越','趕':'赶',
  '趙':'赵','趣':'趣','趨':'趋','足':'足','躍':'跃','身':'身','軀':'躯','車':'车','軍':'军','軒':'轩',
  '軟':'软','較':'较','載':'载','輔':'辅','輕':'轻','輛':'辆','輝':'辉','輩':'辈','輪':'轮','輸':'输',
  '轉':'转','轟':'轰','辛':'辛','辭':'辞','辦':'办','辨':'辨','辯':'辩','農':'农','迎':'迎','近':'近',
  '返':'返','還':'还','這':'这','進':'进','遠':'远','違':'违','連':'连','遲':'迟','迫':'迫','述':'述',
  '迷':'迷','追':'追','退':'退','送':'送','逃':'逃','逆':'逆','透':'透','逐':'逐','途':'途','通':'通',
  '逝':'逝','速':'速','造':'造','逢':'逢','週':'周','遊':'游','運':'运','過':'过','遍':'遍','遏':'遏',
  '道':'道','達':'达','遙':'遥','遜':'逊','遞':'递','適':'适','遭':'遭','遮':'遮','遵':'遵','遷':'迁',
  '選':'选','遺':'遗','避':'避','邁':'迈','邊':'边','邏':'逻','邑':'邑','那':'那','邦':'邦','邪':'邪',
  '郵':'邮','郎':'郎','郡':'郡','部':'部','郭':'郭','都':'都','鄉':'乡','鄭':'郑','鄰':'邻','酒':'酒',
  '配':'配','酌':'酌','醒':'醒','醜':'丑','醫':'医','釀':'酿','釋':'释','里':'里','重':'重','野':'野',
  '量':'量','釐':'厘','金':'金','針':'针','釘':'钉','釣':'钓','鈍':'钝','鈴':'铃','銀':'银','銅':'铜',
  '銘':'铭','鋒':'锋','鋼':'钢','錄':'录','錢':'钱','錦':'锦','錫':'锡','錯':'错','鍊':'链','鍵':'键',
  '鍾':'钟','鎖':'锁','鎮':'镇','鏡':'镜','鐘':'钟','鐵':'铁','鑄':'铸','鑑':'鉴','鑽':'钻','長':'长',
  '門':'门','閃':'闪','閉':'闭','開':'开','閒':'闲','間':'间','聞':'闻','閣':'阁','閱':'阅','闊':'阔',
  '關':'关','闢':'辟','防':'防','阻':'阻','阿':'阿','陀':'陀','附':'附','降':'降','限':'限','院':'院',
  '陣':'阵','除':'除','陪':'陪','陰':'阴','陳':'陈','陵':'陵','陶':'陶','陷':'陷','陸':'陆','陽':'阳',
  '隆':'隆','隊':'队','階':'阶','隔':'隔','際':'际','障':'障','隱':'隐','鄰':'邻','隨':'随','險':'险',
  '隻':'只','雄':'雄','雅':'雅','集':'集','雇':'雇','雙':'双','雜':'杂','雞':'鸡','離':'离','難':'难',
  '雨':'雨','雪':'雪','雲':'云','零':'零','雷':'雷','電':'电','需':'需','震':'震','霖':'霖','霜':'霜',
  '霞':'霞','霧':'雾','露':'露','霸':'霸','靈':'灵','青':'青','靖':'靖','靜':'静','非':'非','靠':'靠',
  '面':'面','革':'革','鞋':'鞋','鞏':'巩','韓':'韩','音':'音','韻':'韵','響':'响','頁':'页','頂':'顶',
  '項':'项','順':'顺','須':'须','預':'预','頑':'顽','頒':'颁','頓':'顿','頗':'颇','領':'领','頭':'头',
  '頻':'频','顆':'颗','題':'题','額':'额','顏':'颜','願':'愿','顛':'颠','類':'类','顧':'顾','顯':'显',
  '風':'风','飄':'飘','飛':'飞','食':'食','飢':'饥','飯':'饭','飲':'饮','飽':'饱','飾':'饰','養':'养',
  '餐':'餐','餘':'余','館':'馆','首':'首','香':'香','馬':'马','馳':'驰','驅':'驱','駐':'驻','駕':'驾',
  '駛':'驶','駝':'驼','駭':'骇','駱':'骆','騎':'骑','騙':'骗','騰':'腾','騷':'骚','驗':'验','驚':'惊',
  '驟':'骤','骨':'骨','體':'体','高':'高','髮':'发','鬆':'松','鬥':'斗','鬧':'闹','鬱':'郁','鬼':'鬼',
  '魂':'魂','魅':'魅','魔':'魔','魚':'鱼','魯':'鲁','鮮':'鲜','鳥':'鸟','鳳':'凤','鳴':'鸣','鴉':'鸦',
  '鴨':'鸭','鴻':'鸿','鴿':'鸽','鵝':'鹅','鶴':'鹤','鷹':'鹰','鹽':'盐','鹿':'鹿','麗':'丽','麥':'麦',
  '麵':'面','麻':'麻','麼':'么','黃':'黄','黎':'黎','黑':'黑','默':'默','點':'点','黨':'党','黯':'黯',
  '鼓':'鼓','鼠':'鼠','鼻':'鼻','齊':'齐','齋':'斋','齒':'齿','齡':'龄','龍':'龙','龐':'庞','龜':'龟',
  '榨':'榨','壓':'压','釀':'酿','壺':'壶','壇':'坛','捨':'舍','棄':'弃','祂':'他','祢':'你','禰':'你',
  '擔':'担','數':'数','嚴':'严','決':'决','勵':'励','執':'执','條':'条','圖':'图','擴':'扩','據':'据',
  '殘':'残','帳':'帐','營':'营','殺':'杀','場':'场','濕':'湿','機':'机','毀':'毁','壞':'坏','凱':'凯',
  '協':'协','參':'参','濫':'滥','劇':'剧','楊':'杨','區':'区','勳':'勋','勸':'劝','叢':'丛','塊':'块',
  '層':'层','師':'师','幣':'币','戀':'恋','戲':'戏','擠':'挤','擬':'拟','攝':'摄','攢':'攒','暉':'晖',
  '構':'构','樓':'楼','檢':'检','沖':'冲','淺':'浅','減':'减','湯':'汤','漁':'渔','漢':'汉','潛':'潜',
  '濁':'浊','濃':'浓','濟':'济','圍':'围','園':'园','奪':'夺','學':'学','實':'实','對':'对','寬':'宽',
  '墳':'坟','煉':'炼','鍊':'链','鏽':'锈','纏':'缠','繃':'绷','彌':'弥','禱':'祷','禱':'祷','禱':'祷'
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
    aliases: ['我的生命献给你', 'iwillofferyoumylife'],
    title: '我的生命献给你 (I Will Offer You My Life)',
    artist: '赞美之泉',
    originalKey: 'A',
    tempo: '66 BPM',
    content: `[Verse]
[A]献上生命 [E/G#]给最爱的[F#m]耶稣
[D]完全顺服 [D/E]完全[A]降服 [A/C#]
[D]因你恩典 [D/E]使我得以[A]事奉[E/G#]你 [F#m]
[Bm]你的选召 [Esus4]没有怀疑 [E]

[Chorus]
[A]我的生命献给你 [E/G#]背起十架[F#m]跟随你
[D]愿你的荣耀 彰显在我[E]生命
[A]我的心不要忘记 [E/G#]你如何为我[F#m]舍命
[D]耶稣我爱你 [D/E]喜乐地[A]跟随你

[Bridge]
[D]赐给我 [E/D]属于你的梦想
[C#m]带下你国度 [F#m]如在[E/G#]天上
[A]赐给[A/C#]我 [D]奔跑不倦的[E/D]力量
[G]如鹰展翅 [E]上腾翱翔`
  },
  {
    aliases: ['新酒', 'anggurbaru'],
    artistHint: '约书亚',
    title: '新酒 (Anggur Baru)',
    artist: '约书亚乐团',
    originalKey: 'F',
    tempo: '156 BPM',
    content: `[Verse]
[F]我感觉主恩膏充满我们中间
[Bb]神的圣灵[F]正在运行 [Gm7]带下医治的[C]恩典
[F]我看见主圣灵正浇灌众教会
[Bb]兴起他所拣选[C]荣耀[F]子民

[Pre-Chorus]
[Bb]今天是[C/Bb]主所命定的[Am7]日子 [Dm7]
[Gm7]自由的[C]时刻已[F]来到
[Db]罪的锁链[Eb/Db]他完全都[Cm7]断开 [Fm7]
[Bbm]来欢呼[Gm7]赞美他[C]圣名

[Chorus]
[F]新酒浇灌 [Dm7]带下新鲜恩膏
[Gm7]说不尽的喜乐 [Eb]充满[C]我
[F]新油流下 [Dm7]带出大能恩膏
[Gm7]来宣扬我主 [C]荣耀[F]彰显`
  },
  {
    aliases: ['新酒', 'newwine'],
    artistHint: 'hillsong',
    title: '新酒·器皿 (New Wine)',
    artist: 'Hillsong 华语',
    originalKey: 'G',
    tempo: '77 BPM',
    content: `[Verse]
[G]轻轻搅碎 [C]慢慢榨取
[Em]你在酿造 [C]新[G]酒
[G]在土壤里 [C]我已降服
[Em]你在开垦 [C]新[G]土

[Pre-Chorus]
[C]我愿顺服你 [Em]和你温柔[D]双手
[G/B]我要[C]信靠你 [Em]无需全都[D]参透

[Chorus]
[G]让我做你器皿 [C]让我做馨香活祭
[Em]让我生命成就 [C]神你的[G]心意
[G]我已抛下所有 [C]但你赐给我一切
[Em]生命因耶稣 [C]新酒满[G]溢

[Bridge]
[G/B]当新酒[C]流淌 [Em]就有新[D]力量
[G/B]就有新[C]自由 [Em]你国度[D]降临
[G/B]放下旧日[C]所爱 [Em]新火已由[D]我来承载`
  },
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
  if (/^(oh|wo|woah|yeah|hey|whoa|ooh|uh|ah|la|na|c'mon|come on|yes sir|you got it|let's go|sing it|everybody|let's clap|one two|one two three|one two three four|clap your hands)([\s\-]+(oh|wo|woah|yeah|hey|whoa|ooh|ah|la|na|one|two|three|four|sir|come on|c'mon))*$/i.test(stripped)) {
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

// Protected 2–4 char Chinese worship & common words that must NEVER be split mid-word by chords or line wraps
const PROTECTED_ZH_WORDS = [
  '耶和华', '哈利路亚', '以马内利', '十字架', '避难所', '喜乐地', '每一天', '全能神', '主耶稣',
  '耶稣', '基督', '上帝', '天父', '圣灵', '阿们', '和散那', '十架', '恩典', '荣耀', '赞美', '敬拜',
  '歌唱', '欢呼', '高举', '彰显', '忘记', '舍命', '跟随', '生命', '力量', '平安', '喜乐', '信心',
  '盼望', '慈爱', '信实', '祝福', '感谢', '奉献', '祷告', '医治', '释放', '得胜', '复兴', '救主',
  '君王', '宝座', '国度', '圣洁', '圣名', '全能', '永恒', '永远', '我们', '你们', '他们', '自己',
  '世界', '一切', '充满', '降临', '浇灌', '展翅', '上腾', '翱翔', '奔跑', '不倦', '梦想', '顺服',
  '降服', '选召', '怀疑', '背起', '属于', '天上', '地上', '天使', '万民', '万国', '万族', '万邦',
  '全地', '宇宙', '穹苍', '晨星', '太阳', '高山', '深谷', '幽谷', '旷野', '沙漠', '活水', '涌流',
  '泉源', '江河', '海洋', '风暴', '黑暗', '光明', '光芒', '照亮', '温暖', '怀抱', '双手', '双膝',
  '跪拜', '俯伏', '抬头', '仰望', '依靠', '倚靠', '信靠', '相信', '交托', '摆上', '献上', '回应',
  '呼召', '呼求', '渴慕', '寻求', '遇见', '看见', '听见', '知道', '明白', '认识', '经历', '见证',
  '宣告', '宣扬', '传扬', '颂扬', '称颂', '称谢', '尊崇', '尊贵', '权柄', '大能', '能力', '奇迹',
  '神迹', '应许', '约定', '盟约', '救赎', '赦免', '饶恕', '洁净', '更新', '改变', '创造', '塑造',
  '带领', '引导', '保护', '看顾', '保守', '陪伴', '同行', '同在', '恩膏', '火热', '点燃', '兴起',
  '破碎', '软弱', '刚强', '勇敢', '坚强', '坚定', '安稳', '安静', '安息', '安慰', '擦干', '眼泪',
  '泪水', '忧伤', '痛苦', '重担', '捆绑', '自由', '真理', '道路', '脚步', '方向', '明天', '今天',
  '每天', '一生', '今生', '直到', '从此', '不再', '不能', '不要', '没有', '因为', '所以', '虽然',
  '但是', '无论', '只要', '唯有', '单单', '完全', '深深', '轻轻', '紧紧', '大大', '不停', '不断',
  '重新', '再次', '已经', '将要', '成为', '得以', '事奉', '服事', '服侍', '最爱', '亲爱', '宝贵',
  '美丽', '美好', '奇妙', '伟大', '配得', '值得', '给我', '为你', '爱我', '爱你', '救我', '主啊',
  '神啊', '父啊', '我神', '我主', '我心', '我灵', '我口', '我手', '灵魂', '心灵', '内心', '心肠',
  '肉体', '罪恶', '仇敌', '权势', '坟墓', '复活', '羔羊', '牧者', '磐石', '盾牌', '高台', '旌旗',
  '祭坛', '冠冕', '天堂', '天家', '家园', '教会', '世代', '子民', '儿女', '朋友', '弟兄', '姐妹',
  '新酒', '器皿', '压榨', '榨取', '炼净', '精金', '新事', '成就', '唱歌', '跳舞', '拍手', '倾倒',
  '满溢', '流淌', '等候', '静候', '仰慕', '爱慕', '温柔', '怜悯', '宽恕', '饶恕', '公义', '圣善',
  '清晨', '黑夜', '白昼', '夜晚', '早晨', '星宿', '彩虹', '翅膀', '风浪', '雨水', '春雨', '秋雨',
  '干涸', '荒芜', '丰盛', '丰富', '恩惠', '怜恤', '良善', '奇妙', '作为', '奇事', '救恩', '福音',
  '平安', '兴盛', '荣耀', '尊荣', '赞叹', '惊叹', '感动', '触摸', '医治', '缠裹', '坚固', '建立',
  '恢复', '倒塌', '破口', '谦卑', '回转', '悔改', '渴望', '期盼', '盼望', '落空', '纵然', '前路',
  '迷茫', '失望', '困难', '艰难', '患难', '试炼', '考验', '熬炼', '得力', '重新', '行走', '站立',
  '争战', '胜利', '凯歌', '欢欣', '快乐', '微笑', '原谅', '包容', '接纳', '扶持', '拥抱', '肩膀',
  '扛起', '所有', '地方', '绽放', '光芒', '地方', '永远', '永恒', '时常', '时时', '大声', '齐来',
  '所造', '万物', '苏醒', '超越', '时空', '覆盖', '地极', '洋海', '大浪', '众水', '声音', '胜过',
  '拯救', '我的', '你的', '他的', '她的', '它的', '这个', '那个', '一切', '所有', '任何', '什么',
  '进入', '来到', '存在', '开启', '珍惜', '拥有', '供应', '分享', '领受', '圣经', '卸下', '主义', '完美'
];

const NO_SPLIT_BEFORE_ZH = new Set([...'的地得了着过们中里上下前后啊呀呢吗吧哦喔啦嘛']);
const NO_SPLIT_AFTER_ZH = new Set([...'不最很更太真好每一这那被把向在从为给让使将对与和及乃']);

/**
 * Find the safest, most natural split index in a line (never cutting inside English words or protected Chinese words).
 * Returns -1 if no clean split index is found.
 */
function findSafeSplitIndex(line, minRatio = 0.28, maxRatio = 0.74) {
  const len = line.length;
  const minIdx = Math.max(2, Math.floor(len * minRatio));
  const maxIdx = Math.min(len - 2, Math.ceil(len * maxRatio));
  if (minIdx > maxIdx) return -1;
  const mid = len / 2;
  const hasZh = /[\u4e00-\u9fff]/.test(line);

  // 1. Punctuation boundary closest to midpoint
  let bestPunct = -1;
  let bestPunctDist = Infinity;
  for (let i = minIdx; i <= maxIdx; i++) {
    if (/[，,、；;。！？!?]/.test(line[i - 1])) {
      let target = i;
      while (target < len - 1 && line[target] === ' ') target++;
      const d = Math.abs(target - mid);
      if (target >= minIdx && target <= maxIdx && d < bestPunctDist) {
        bestPunctDist = d;
        bestPunct = target;
      }
    }
  }
  if (bestPunct !== -1) return bestPunct;

  // 2. Space boundary closest to midpoint (applies to BOTH Chinese spaced phrases and English!)
  let bestSpace = -1;
  let bestSpaceDist = Infinity;
  for (let i = minIdx; i <= maxIdx; i++) {
    if (line[i - 1] === ' ' && line[i] !== ' ') {
      const d = Math.abs(i - mid);
      if (d < bestSpaceDist) {
        bestSpaceDist = d;
        bestSpace = i;
      }
    }
  }
  if (bestSpace !== -1) return bestSpace;

  // For non-Chinese (English) lines with no punctuation or space in range, NEVER cut mid-word
  if (!hasZh) return -1;

  // 3. Chinese line with no spaces/punctuation: avoid cutting inside protected words or across English words
  const blocked = new Set();
  for (const w of PROTECTED_ZH_WORDS) {
    let pos = line.indexOf(w);
    while (pos !== -1) {
      for (let k = pos + 1; k < pos + w.length; k++) blocked.add(k);
      pos = line.indexOf(w, pos + 1);
    }
  }
  // Never cut inside contiguous ASCII/English word or between punctuation and its preceding char
  for (let i = 1; i < len; i++) {
    if (/[A-Za-z0-9'’]/.test(line[i - 1]) && /[A-Za-z0-9'’]/.test(line[i])) blocked.add(i);
    if (NO_SPLIT_BEFORE_ZH.has(line[i])) blocked.add(i);
    if (NO_SPLIT_AFTER_ZH.has(line[i - 1])) blocked.add(i);
  }

  let bestSafe = -1;
  let bestSafeDist = Infinity;
  for (let i = minIdx; i <= maxIdx; i++) {
    if (blocked.has(i)) continue;
    const d = Math.abs(i - mid);
    if (d < bestSafeDist) {
      bestSafeDist = d;
      bestSafe = i;
    }
  }
  return bestSafe;
}

/**
 * Split overly long run-on lyric lines into clean, balanced, singable stage lines (<= 24 chars for Chinese, <= 60 for English).
 */
function splitLongLyricLine(rawLine) {
  const line = String(rawLine || '').replace(/\u3000/g, ' ').replace(/\s+/g, ' ').trim();
  if (!line) return [];
  const hasZh = /[\u4e00-\u9fff]/.test(line);
  const maxLen = hasZh ? 24 : 60;
  if (line.length <= maxLen) return [line];

  // Tokenize by spaces or Chinese punctuation while preserving punctuation at end of phrase
  const rawTokens = [];
  if (hasZh) {
    const parts = line.split(/(?<=[，,、；;。！？!?])\s*|\s+/).map((p) => p.trim()).filter(Boolean);
    for (const p of parts) {
      if (p.length <= maxLen) {
        rawTokens.push(p);
      } else {
        // Recursively split an unusually long unspaced Chinese clause at safe word boundaries
        let rem = p;
        while (rem.length > maxLen) {
          const cut = findSafeSplitIndex(rem, 0.32, 0.68);
          if (cut <= 0) break;
          rawTokens.push(rem.slice(0, cut).trim());
          rem = rem.slice(cut).trim();
        }
        if (rem) rawTokens.push(rem);
      }
    }
  } else {
    const parts = line.split(/(?<=[,;!?])\s+/).map((p) => p.trim()).filter(Boolean);
    for (const p of parts) {
      if (p.length <= maxLen) {
        rawTokens.push(p);
      } else {
        let rem = p;
        while (rem.length > maxLen) {
          const cut = findSafeSplitIndex(rem, 0.30, 0.70);
          if (cut <= 0) break;
          rawTokens.push(rem.slice(0, cut).trim());
          rem = rem.slice(cut).trim();
        }
        if (rem) rawTokens.push(rem);
      }
    }
  }

  if (rawTokens.length <= 1) return [line];

  // Pack tokens cleanly into balanced lines (for Chinese spaced phrases, prefer 2 balanced phrases per line, max 20 chars)
  const targetMax = hasZh ? 19 : 56;
  const packed = [];
  let current = rawTokens[0];
  let phraseCount = 1;
  for (let i = 1; i < rawTokens.length; i++) {
    const next = rawTokens[i];
    const sep = /[，,、；;。！？!?]$/.test(current) ? '' : ' ';
    const candidate = `${current}${sep}${next}`;
    // Allow combining a short 2-3 char continuation (e.g. 尊贵 权柄) up to 3 phrases if <= 17 chars,
    // otherwise keep crisp 2-phrase rhythm (10-19 chars) so lines stay rhythmic and balanced on stage!
    const allowMerge = hasZh
      ? (candidate.length <= targetMax && (phraseCount < 2 || (next.length <= 3 && candidate.length <= 17)))
      : (candidate.length <= targetMax);
    if (allowMerge) {
      current = candidate;
      phraseCount++;
    } else {
      packed.push(current);
      current = next;
      phraseCount = 1;
    }
  }
  if (current) packed.push(current);

  // Merge tiny orphan last line (<= 4 Chinese chars) into previous line if combined <= 24 chars
  if (hasZh && packed.length >= 2 && packed[packed.length - 1].length <= 4) {
    const prev = packed[packed.length - 2];
    const last = packed[packed.length - 1];
    if (prev.length + 1 + last.length <= 24) {
      packed[packed.length - 2] = `${prev} ${last}`;
      packed.pop();
    }
  }

  return packed;
}

/**
 * Segment a flat list of short lyric lines (from synced LRCLIB lyrics with no blank lines)
 * into logical stanzas by detecting repeated Chorus blocks or balanced 4-line verses.
 */
function segmentFlatLyricsIntoStanzas(lines, normLineKey) {
  const n = lines.length;
  if (n < 8) return [lines];

  const keys = lines.map(normLineKey);

  // Search for the strongest repeated non-overlapping multi-line block (size 2..6 lines)
  let bestMatch = null;
  for (let size = Math.min(6, Math.floor(n / 2)); size >= 2; size--) {
    for (let start = 0; start <= n - size * 2; start++) {
      const sig = keys.slice(start, start + size).join('|');
      if (!sig || keys.slice(start, start + size).some((k) => !k)) continue;
      const occurrences = [start];
      let scan = start + size;
      while (scan <= n - size) {
        if (keys.slice(scan, scan + size).join('|') === sig) {
          occurrences.push(scan);
          scan += size;
        } else {
          scan++;
        }
      }
      if (occurrences.length >= 2) {
        const score = size * 10 + occurrences.length * 6;
        if (!bestMatch || score > bestMatch.score) {
          bestMatch = { size, occurrences, score };
        }
      }
    }
  }

  const chunkStretch = (slice) => {
    if (slice.length <= 6) return slice.length > 0 ? [slice] : [];
    const chunks = [];
    let i = 0;
    while (i < slice.length) {
      const rem = slice.length - i;
      if (rem <= 6) {
        chunks.push(slice.slice(i));
        break;
      }
      if (rem === 7) {
        chunks.push(slice.slice(i, i + 4), slice.slice(i + 4));
        break;
      }
      chunks.push(slice.slice(i, i + 4));
      i += 4;
    }
    return chunks;
  };

  if (bestMatch) {
    const stanzas = [];
    let cursor = 0;
    for (const occStart of bestMatch.occurrences) {
      if (occStart > cursor) {
        stanzas.push(...chunkStretch(lines.slice(cursor, occStart)));
      }
      stanzas.push(lines.slice(occStart, occStart + bestMatch.size));
      cursor = occStart + bestMatch.size;
    }
    if (cursor < n) {
      stanzas.push(...chunkStretch(lines.slice(cursor)));
    }
    return stanzas.filter((s) => s.length > 0);
  }

  // No exact repeated block: divide cleanly into balanced 4-line stanzas
  return chunkStretch(lines);
}

/**
 * Smartly classify paragraphs into authentic Intro / Verse / Pre-Chorus / Chorus / Bridge
 * using REPETITION FREQUENCY analysis (so non-chorus paragraphs are NEVER mislabeled as Chorus!),
 * and deduplicate repeated sections cleanly.
 */
export function buildChordSheetFromPlainLyrics(rawLyrics, targetKey = 'G', autoPlaceStarterChords = true) {
  const clean = toSimplified(
    String(rawLyrics || '')
      .replace(/\r\n/g, '\n')
      .replace(/[\u2028\u2029]/g, '\n')
      .replace(/\u3000/g, ' ')
      .replace(/—{4,}|-{5,}|={5,}|_{5,}/g, '\n\n')
  ).trim();
  if (!clean) return '';

  const normLineKey = (s) =>
    s.toLowerCase().replace(/[\s，,。\.！!？?、；;：:'"“”‘’()（）\[\]【】《》\-—~·]/g, '');

  const SECTION_HEADER_RE = /^[\[(（【]?(verse|chorus|bridge|pre-chorus|intro|outro|interlude|ending|tag|coda|主歌|副歌|桥段|前奏|间奏|尾奏|导歌|副歌前)\s*\d*[\])）】]?[:：]?$/i;
  const CREDIT_LINE_RE = /^(作[词曲编]|词曲|编曲|演唱|主唱|专辑|翻译|制作|和声|吉他|钢琴)\s*[:：]/;

  // Insert blank line around any explicit section header or (间奏) cue so single-\n sources split cleanly
  const withHeaderBreaks = clean.replace(
    /\n(\s*[\[(（【]?(?:verse|chorus|bridge|pre-chorus|intro|outro|interlude|主歌|副歌|桥段|前奏|间奏|尾奏|导歌)\s*\d*[\])）】]?[:：]?\s*)\n/gi,
    '\n\n$1\n\n'
  );

  let rawParagraphs = withHeaderBreaks
    .split(/\n\s*\n+/)
    .map((p) =>
      p
        .split('\n')
        .map((l) => cleanLiveAdLibs(l).replace(/\s+/g, ' ').trim())
        .filter((line) => line.length > 0 && !SECTION_HEADER_RE.test(line) && !CREDIT_LINE_RE.test(line))
    )
    .filter((lines) => lines.length > 0);

  if (rawParagraphs.length === 0) return '';

  // Recover distinct stanzas when source had NO blank lines (single-\n collapsed format)
  if (rawParagraphs.length === 1) {
    const onlyLines = rawParagraphs[0];
    const avgLen = onlyLines.reduce((acc, l) => acc + l.length, 0) / onlyLines.length;
    const longCount = onlyLines.filter((l) => l.length >= 28).length;

    if (onlyLines.length >= 2 && onlyLines.length <= 8 && (avgLen >= 25 || longCount >= 2)) {
      // Format A: One stanza per line (common in SOP Album 30/31 & compressed chord books)
      // Group consecutive short lines (<= 24 chars) as one stanza; treat each long stanza line (>= 26 chars) as its own stanza
      const grouped = [];
      let shortBuf = [];
      for (const l of onlyLines) {
        if (l.length >= 26) {
          if (shortBuf.length > 0) {
            grouped.push(shortBuf);
            shortBuf = [];
          }
          grouped.push([l]);
        } else {
          shortBuf.push(l);
          if (shortBuf.length >= 4) {
            grouped.push(shortBuf);
            shortBuf = [];
          }
        }
      }
      if (shortBuf.length > 0) grouped.push(shortBuf);
      rawParagraphs = grouped;
    } else if (onlyLines.length >= 8) {
      // Format B: Flat LRCLIB synced-lyrics lines with no blank line breaks
      rawParagraphs = segmentFlatLyricsIntoStanzas(onlyLines, normLineKey);
    }
  }

  // Split overly long run-on lines inside every stanza, and subdivide any mega-paragraph (>= 10 lines)
  const expandedParagraphs = [];
  for (const para of rawParagraphs) {
    const splitLines = [];
    for (const l of para) {
      splitLines.push(...splitLongLyricLine(l));
    }
    if (splitLines.length >= 10) {
      expandedParagraphs.push(...segmentFlatLyricsIntoStanzas(splitLines, normLineKey));
    } else if (splitLines.length > 0) {
      expandedParagraphs.push(splitLines);
    }
  }
  rawParagraphs = expandedParagraphs;

  // Step 1: Collapse immediate repeated lines inside each paragraph & merge broken short English caption lines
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

  // Step 2: Fuzzy-group identical or near-identical live repeats (similarity >= 0.72),
  // NEVER allowing a shorter repeated ending tag to overwrite and truncate a full stanza!
  const uniqueParas = [];
  processedParas.forEach((p, idx) => {
    const flatSig = p.sig.replace(/\n/g, '');
    const existing = uniqueParas.find((u) => {
      // Exact or near-exact repeat
      if (u.flatSig === flatSig) return true;
      // Shorter repeated ending tag already contained inside an existing stanza -> count & skip without truncating!
      if (flatSig.length >= 12 && u.flatSig.includes(flatSig)) return true;
      // If new paragraph contains existing completely and is substantially longer, merge & upgrade to the fuller stanza
      if (u.flatSig.length >= 12 && flatSig.includes(u.flatSig)) return true;
      return paragraphSimilarity(u.flatSig, flatSig) >= 0.72;
    });
    if (existing) {
      existing.count += 1;
      // Only upgrade existing if new paragraph is strictly a superset (never truncate a full verse with a 2-line tag!)
      if (flatSig.includes(existing.flatSig) && flatSig.length > existing.flatSig.length * 1.15) {
        existing.lines = p.lines;
        existing.sig = p.sig;
        existing.flatSig = flatSig;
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
    return { label: 'Verse', kind: 'verse', lines: p.lines };
  });

  // Number Verse 1 / Verse 2 cleanly whenever there are 2+ Verse sections
  const totalVerses = labeledSections.filter((s) => s.kind === 'verse').length;
  if (totalVerses >= 2) {
    let vIdx = 0;
    for (const s of labeledSections) {
      if (s.kind === 'verse') {
        vIdx++;
        s.label = `Verse ${vIdx}`;
      }
    }
  }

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

    const trimmed = line.replace(/\u3000/g, ' ').replace(/\s+/g, ' ').trim();
    if (!trimmed) return '';

    const hasZh = /[\u4e00-\u9fff]/.test(trimmed);
    const minTwoChordLen = hasZh ? 7 : 14;
    if (trimmed.length < minTwoChordLen) {
      return `[${c1}]${trimmed}`;
    }

    const splitAt = findSafeSplitIndex(trimmed, 0.25, 0.78);
    if (splitAt > 0 && splitAt < trimmed.length) {
      const left = trimmed.slice(0, splitAt);
      const right = trimmed.slice(splitAt).trimStart();
      if (left.trim() && right) {
        return `[${c1}]${left}[${c2}]${right}`;
      }
    }
    return `[${c1}]${trimmed}`;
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
