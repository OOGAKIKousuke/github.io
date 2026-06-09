#!/usr/bin/env node

/**
 * IKIGAI SHELF — SNS Post Generator
 * ==================================
 * Reads the 30-day content calendar and outputs a formatted daily digest
 * showing exactly what to post on each platform.
 *
 * Usage:
 *   node generate-posts.js              → Auto-detect today's day (Day 1 = launch date)
 *   node generate-posts.js 5            → Show content for Day 5
 *   node generate-posts.js --week 1     → Show the full first week
 *   node generate-posts.js --all        → Print all 30 days
 *   node generate-posts.js --preview 3  → Preview next 3 days from today
 *   node generate-posts.js --stats      → Show campaign statistics
 */

const fs = require('fs');
const path = require('path');

// ──────────────────────────────────────────
// Configuration
// ──────────────────────────────────────────

const CALENDAR_PATH = path.join(__dirname, '..', 'content-calendar.json');
const APP_URL = 'https://frolicking-sunshine-69a21d.netlify.app/';
const CAMPAIGN_START_DATE = process.env.CAMPAIGN_START_DATE || null; // Set ISO date to track real days

// Platform character limits
const LIMITS = {
  x: 280,
  instagram: 2200,
  note_title: 100,
};

// ANSI colour codes for terminal output
const COLOR = {
  reset:   '\x1b[0m',
  bold:    '\x1b[1m',
  dim:     '\x1b[2m',
  red:     '\x1b[31m',
  green:   '\x1b[32m',
  yellow:  '\x1b[33m',
  blue:    '\x1b[34m',
  magenta: '\x1b[35m',
  cyan:    '\x1b[36m',
  white:   '\x1b[37m',
  bgBlack: '\x1b[40m',
  bgBrown: '\x1b[48;5;94m',
};

// ──────────────────────────────────────────
// Helpers
// ──────────────────────────────────────────

function c(code, text) {
  return `${COLOR[code]}${text}${COLOR.reset}`;
}

function bold(text)    { return c('bold', text); }
function dim(text)     { return c('dim', text); }
function yellow(text)  { return c('yellow', text); }
function cyan(text)    { return c('cyan', text); }
function green(text)   { return c('green', text); }
function magenta(text) { return c('magenta', text); }
function red(text)     { return c('red', text); }

function hr(char = '─', width = 70) {
  return dim(char.repeat(width));
}

function wrapText(text, maxWidth = 68, prefix = '  ') {
  const words = text.split(' ');
  const lines = [];
  let current = '';
  for (const word of words) {
    if ((current + ' ' + word).trim().length > maxWidth) {
      lines.push(prefix + current.trim());
      current = word;
    } else {
      current = (current + ' ' + word).trim();
    }
  }
  if (current) lines.push(prefix + current.trim());
  return lines.join('\n');
}

function charCount(text, limit) {
  const count = text.length;
  const pct = Math.round((count / limit) * 100);
  const bar = '█'.repeat(Math.min(Math.round(pct / 5), 20));
  const empty = '░'.repeat(20 - bar.length);
  const color = pct > 90 ? 'red' : pct > 70 ? 'yellow' : 'green';
  return `${COLOR[color]}${bar}${empty}${COLOR.reset} ${count}/${limit} chars (${pct}%)`;
}

function getPillarEmoji(pillar) {
  const map = {
    'IKIGAI教育':           '🎓',
    '日々の振り返りプロンプト': '💭',
    '成功体験談':           '✨',
    'アプリ機能紹介':        '📱',
    'ウェルビーイングのヒント': '🌿',
    '日本の知恵':           '🏯',
  };
  return map[pillar] || '📌';
}

function getDayOfCampaign() {
  if (!CAMPAIGN_START_DATE) return null;
  const start = new Date(CAMPAIGN_START_DATE);
  const today = new Date();
  const diff = Math.floor((today - start) / (1000 * 60 * 60 * 24)) + 1;
  return diff >= 1 && diff <= 30 ? diff : null;
}

function loadCalendar() {
  if (!fs.existsSync(CALENDAR_PATH)) {
    console.error(red(`\n  ✕ Content calendar not found at:\n    ${CALENDAR_PATH}\n`));
    process.exit(1);
  }
  try {
    return JSON.parse(fs.readFileSync(CALENDAR_PATH, 'utf8'));
  } catch (e) {
    console.error(red(`\n  ✕ Failed to parse content-calendar.json:\n    ${e.message}\n`));
    process.exit(1);
  }
}

function findDay(calendar, dayNumber) {
  const day = calendar.days.find(d => d.day === dayNumber);
  if (!day) {
    console.error(red(`\n  ✕ Day ${dayNumber} not found in calendar. Valid range: 1–${calendar.days.length}\n`));
    process.exit(1);
  }
  return day;
}

// ──────────────────────────────────────────
// Renderers
// ──────────────────────────────────────────

function renderDayHeader(day) {
  const emoji = getPillarEmoji(day.pillar);
  console.log('\n' + hr('═'));
  console.log(bold(yellow(`  DAY ${String(day.day).padStart(2, '0')} ─ ${emoji} ${day.theme}`)));
  console.log(dim(`  Pillar: ${day.pillar}`));
  console.log(hr('═'));
}

function renderXPost(day) {
  console.log('\n' + bold(cyan('  ╔══ 𝕏 (TWITTER) POST ══')));
  console.log(hr('─', 65));

  const lines = day.x_post.split('\n');
  lines.forEach(line => {
    console.log('  ' + line);
  });

  console.log('\n  ' + charCount(day.x_post, LIMITS.x));

  // Extract and highlight hashtags
  const hashtags = day.x_post.match(/#[\w　-鿿]+/g) || [];
  if (hashtags.length) {
    console.log('\n  ' + dim('Hashtags: ') + cyan(hashtags.join('  ')));
  }

  // Scheduling suggestion
  console.log('\n  ' + dim('⏰ Recommended posting time: 8:00 AM JST | 9:00 PM JST (peak engagement)'));
}

function renderInstagramPost(day) {
  console.log('\n' + bold(magenta('  ╔══ INSTAGRAM CAPTION ══')));
  console.log(hr('─', 65));

  const lines = day.instagram_caption.split('\n');
  lines.forEach(line => {
    console.log('  ' + line);
  });

  console.log('\n  ' + charCount(day.instagram_caption, LIMITS.instagram));

  // Extract and count hashtags
  const hashtags = day.instagram_caption.match(/#[\w　-鿿]+/g) || [];
  if (hashtags.length) {
    const hashtagStr = hashtags.join('  ');
    console.log('\n  ' + dim(`Hashtags (${hashtags.length}/30): `) + magenta(hashtags.join('  ')));

    if (hashtags.length > 30) {
      console.log('  ' + red(`  ⚠ Warning: Instagram allows max 30 hashtags (current: ${hashtags.length})`));
    }
  }

  console.log('\n  ' + dim('⏰ Recommended posting time: 12:00 PM JST | 8:00 PM JST'));
  console.log('  ' + dim('📸 Image suggestion: ') + dim(getImageSuggestion(day.pillar)));
}

function renderNotePost(day) {
  if (!day.note_title) return;

  console.log('\n' + bold(green('  ╔══ NOTE BLOG ARTICLE ══')));
  console.log(hr('─', 65));
  console.log('\n  ' + bold('Title: ') + green(day.note_title));
  console.log('  ' + charCount(day.note_title, LIMITS.note_title));
  console.log('\n  ' + dim('📝 Suggested word count: 1,500–2,500 words'));
  console.log('  ' + dim('🏷️  Suggested tags: IKIGAI, ウェルビーイング, 自己成長, 生き方, 日本哲学'));
  console.log('  ' + dim('⏰ Publish: 10:00 AM JST (ideal for note.com algorithm)'));

  // Article outline based on pillar
  const outline = getNoteOutline(day.pillar, day.theme);
  if (outline) {
    console.log('\n  ' + dim('📋 Suggested structure:'));
    outline.forEach((section, i) => {
      console.log('  ' + dim(`    ${i + 1}. ${section}`));
    });
  }
}

function getImageSuggestion(pillar) {
  const map = {
    'IKIGAI教育':           '自然の中のIKIGAI図・手書き風インフォグラフィック',
    '日々の振り返りプロンプト': 'ノートとペン・朝の光・温かいお茶',
    '成功体験談':           '人物のシルエット・夕暮れの風景・希望を感じる自然',
    'アプリ機能紹介':        'スマートフォンのモックアップ・アプリスクリーンショット',
    'ウェルビーイングのヒント': '自然・花・緑・穏やかな風景',
    '日本の知恵':           '日本の伝統文化・茶道・禅庭・桜',
  };
  return map[pillar] || '温かみのある自然・ライフスタイル写真';
}

function getNoteOutline(pillar, theme) {
  const outlines = {
    'IKIGAI教育': [
      'はじめに：なぜIKIGAIが今必要か',
      '本論：テーマの深掘り（研究・データ・事例）',
      'IKIGAIとの具体的な繋がり',
      '実践方法：今日からできること3ステップ',
      'まとめ：次のアクション',
    ],
    '成功体験談': [
      'はじめに：この方のプロフィール紹介',
      'ビフォー：変化前の状況と悩み',
      '転機：IKIGAI SHELFとの出会い',
      '変化：診断・ジャーナリングで気づいたこと',
      'アフター：現在の状況と変化',
      '読者へのメッセージ',
    ],
    'ウェルビーイングのヒント': [
      'はじめに：このヒントが必要な現代の課題',
      '科学的根拠：研究や専門家の知見',
      '日本の智慧との繋がり',
      '具体的な実践方法（ステップバイステップ）',
      'IKIGAI SHELFでの取り入れ方',
      'まとめ',
    ],
  };
  return outlines[pillar] || null;
}

function renderDaySummary(day) {
  console.log('\n' + hr('─', 70));
  console.log(bold('  📋 TODAY\'S POSTING CHECKLIST'));
  console.log(hr('─', 70));

  const tasks = [
    `[ ] 𝕏 Post: ${day.x_post.split('\n')[0].substring(0, 50)}...`,
    `[ ] Instagram: ${day.instagram_caption.split('\n')[0].substring(0, 50)}...`,
  ];
  if (day.note_title) {
    tasks.push(`[ ] note Article: ${day.note_title.substring(0, 50)}${day.note_title.length > 50 ? '...' : ''}`);
  }

  tasks.forEach(task => console.log('  ' + task));
  console.log('\n  ' + dim('App URL: ') + cyan(APP_URL));
}

// ──────────────────────────────────────────
// Display functions for different modes
// ──────────────────────────────────────────

function displayDay(calendar, dayNumber) {
  const day = findDay(calendar, dayNumber);

  renderDayHeader(day);
  renderXPost(day);
  renderInstagramPost(day);
  renderNotePost(day);
  renderDaySummary(day);

  console.log('\n' + hr('═') + '\n');
}

function displayWeek(calendar, weekNumber) {
  const startDay = (weekNumber - 1) * 7 + 1;
  const endDay = Math.min(startDay + 6, 30);

  console.log('\n' + hr('═'));
  console.log(bold(yellow(`  📅 WEEK ${weekNumber} OVERVIEW (Days ${startDay}–${endDay})`)));
  console.log(hr('═'));

  for (let d = startDay; d <= endDay; d++) {
    const day = calendar.days.find(dd => dd.day === d);
    if (!day) continue;

    const emoji = getPillarEmoji(day.pillar);
    const hasNote = day.note_title ? green(' [note記事あり]') : '';
    console.log(`\n  ${bold(`Day ${String(d).padStart(2, '0')}:`)} ${emoji} ${yellow(day.theme)}${hasNote}`);
    console.log('  ' + dim(`Pillar: ${day.pillar}`));

    // X post preview
    const xPreview = day.x_post.split('\n')[0].substring(0, 60);
    console.log('  ' + cyan('𝕏  ') + dim(`"${xPreview}..."`));

    if (day.note_title) {
      console.log('  ' + green('📝 ') + dim(`Note: ${day.note_title.substring(0, 60)}...`));
    }
  }

  console.log('\n' + hr('═') + '\n');
}

function displayAll(calendar) {
  console.log('\n' + hr('═'));
  console.log(bold(yellow('  📅 FULL 30-DAY CONTENT CALENDAR — IKIGAI SHELF')));
  console.log(hr('═'));

  calendar.days.forEach(day => {
    const emoji = getPillarEmoji(day.pillar);
    const hasNote = day.note_title ? green('  📝 note') : '';
    const xPreview = day.x_post.split('\n')[0].substring(0, 55);
    const igPreview = day.instagram_caption.split('\n')[0].substring(0, 40);

    console.log(`  ${bold(`Day ${String(day.day).padStart(2, '0')}:`)} ${emoji} ${yellow(day.theme)}${hasNote}`);
    console.log('  ' + dim(`  Pillar: ${day.pillar}`));
    console.log('  ' + cyan('  𝕏  ') + dim(`"${xPreview}..."`));
    console.log('  ' + magenta('  IG ') + dim(`"${igPreview}..."`));
    if (day.note_title) {
      console.log('  ' + green('  📝 ') + dim(`"${day.note_title.substring(0, 60)}..."`));
    }
    console.log('');
  });

  // Pillar distribution stats
  const pillarCounts = {};
  calendar.days.forEach(d => {
    pillarCounts[d.pillar] = (pillarCounts[d.pillar] || 0) + 1;
  });

  console.log(hr('─'));
  console.log(bold('  📊 Content Pillar Distribution'));
  Object.entries(pillarCounts).forEach(([pillar, count]) => {
    const bar = '█'.repeat(count);
    const pct = Math.round((count / 30) * 100);
    console.log(`  ${getPillarEmoji(pillar)} ${pillar.padEnd(20)} ${green(bar.padEnd(10))} ${count} days (${pct}%)`);
  });
  console.log('\n' + hr('═') + '\n');
}

function displayStats(calendar) {
  console.log('\n' + hr('═'));
  console.log(bold(yellow('  📊 CAMPAIGN STATISTICS — IKIGAI SHELF')));
  console.log(hr('═'));

  const totalDays = calendar.days.length;
  const noteDays = calendar.days.filter(d => d.note_title).length;
  const totalXPosts = totalDays;
  const totalIGPosts = totalDays;
  const totalNoteArticles = noteDays;

  console.log(`\n  ${bold('Campaign Duration:')} ${totalDays} days`);
  console.log(`  ${bold('Total X Posts:')} ${totalXPosts}`);
  console.log(`  ${bold('Total Instagram Posts:')} ${totalIGPosts}`);
  console.log(`  ${bold('Total note Articles:')} ${totalNoteArticles} (every 7 days)`);
  console.log(`  ${bold('Total Content Pieces:')} ${totalXPosts + totalIGPosts + totalNoteArticles}`);

  // Average character counts
  const avgXLen = Math.round(calendar.days.reduce((sum, d) => sum + d.x_post.length, 0) / totalDays);
  const avgIGLen = Math.round(calendar.days.reduce((sum, d) => sum + d.instagram_caption.length, 0) / totalDays);

  console.log(`\n  ${bold('Average X post length:')} ${avgXLen} chars / ${LIMITS.x} limit`);
  console.log(`  ${bold('Average IG caption length:')} ${avgIGLen} chars / ${LIMITS.instagram} limit`);

  // Pillar distribution
  const pillarCounts = {};
  calendar.days.forEach(d => {
    pillarCounts[d.pillar] = (pillarCounts[d.pillar] || 0) + 1;
  });

  console.log('\n  ' + bold('Content Pillar Distribution:'));
  Object.entries(pillarCounts)
    .sort((a, b) => b[1] - a[1])
    .forEach(([pillar, count]) => {
      const pct = Math.round((count / totalDays) * 100);
      const bar = '█'.repeat(count);
      console.log(`  ${getPillarEmoji(pillar)} ${pillar.padEnd(22)} ${green(bar)} ${count}日 (${pct}%)`);
    });

  // Hashtag analysis
  const allHashtags = [];
  calendar.days.forEach(d => {
    const tags = d.x_post.match(/#[\w　-鿿]+/g) || [];
    allHashtags.push(...tags);
  });

  const hashtagFreq = {};
  allHashtags.forEach(tag => {
    hashtagFreq[tag] = (hashtagFreq[tag] || 0) + 1;
  });

  const topHashtags = Object.entries(hashtagFreq)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10);

  console.log('\n  ' + bold('Top 10 X Hashtags:'));
  topHashtags.forEach(([tag, count]) => {
    console.log(`  ${cyan(tag.padEnd(28))} ${dim(`used ${count} times`)}`);
  });

  // Campaign progress
  const campaignDay = getDayOfCampaign();
  if (campaignDay) {
    const progress = Math.round((campaignDay / totalDays) * 100);
    const bar = '█'.repeat(Math.round(progress / 5));
    const empty = '░'.repeat(20 - bar.length);
    console.log('\n  ' + bold('Campaign Progress:'));
    console.log(`  Day ${campaignDay}/${totalDays}  ${green(bar)}${dim(empty)}  ${progress}%`);
  }

  console.log('\n' + hr('═') + '\n');
}

function displayPreview(calendar, days) {
  const campaignDay = getDayOfCampaign();
  const startDay = campaignDay || 1;

  console.log('\n' + hr('═'));
  console.log(bold(yellow(`  📅 UPCOMING ${days} DAYS PREVIEW`)));
  if (campaignDay) {
    console.log(dim(`  (Campaign Day ${campaignDay}, showing Days ${startDay}–${Math.min(startDay + days - 1, 30)})`));
  }
  console.log(hr('═'));

  for (let d = startDay; d < startDay + days && d <= 30; d++) {
    const day = calendar.days.find(dd => dd.day === d);
    if (!day) break;
    const emoji = getPillarEmoji(day.pillar);
    const label = d === startDay ? bold(green(' ← TODAY')) : '';
    console.log(`\n  ${bold(`Day ${String(d).padStart(2, '0')}:`)} ${emoji} ${yellow(day.theme)}${label}`);
    console.log('  ' + dim(`  ${day.pillar}`));

    const xPreview = day.x_post.split('\n')[0].substring(0, 65);
    console.log('  ' + cyan('  𝕏  ') + `"${xPreview}..."`);

    if (day.note_title) {
      console.log('  ' + green('  📝 note: ') + day.note_title.substring(0, 60));
    }
  }

  console.log('\n' + hr('═') + '\n');
}

function showHelp() {
  console.log(`
${bold('IKIGAI SHELF — SNS Post Generator')}
${dim('══════════════════════════════════')}

${bold('Usage:')}
  node generate-posts.js                   Auto-detect today (requires CAMPAIGN_START_DATE)
  node generate-posts.js <day>             Show content for specific day (1–30)
  node generate-posts.js --week <n>        Show full week (1–4)
  node generate-posts.js --preview <n>     Preview next N days from today
  node generate-posts.js --all             Show all 30 days summary
  node generate-posts.js --stats           Show campaign statistics
  node generate-posts.js --help            Show this help

${bold('Environment Variables:')}
  CAMPAIGN_START_DATE=2025-01-01           Set campaign launch date (ISO format)
                                           Enables auto day detection

${bold('Examples:')}
  node generate-posts.js 1                 → Show Day 1 content
  node generate-posts.js --week 2          → Show Week 2 (Days 8–14)
  node generate-posts.js --preview 3       → Next 3 days from today
  CAMPAIGN_START_DATE=2025-01-01 node generate-posts.js  → Auto today

${bold('Output:')}
  • Formatted X (Twitter) post with character count
  • Instagram caption with hashtag analysis
  • note blog article title + suggested outline (weekly)
  • Posting time recommendations
  • Daily checklist

${dim('Campaign: 1000顧客獲得 — 30 Day Sprint')}
${dim('App URL: ' + APP_URL)}
`);
}

// ──────────────────────────────────────────
// Main entry point
// ──────────────────────────────────────────

function main() {
  const args = process.argv.slice(2);

  // Print banner
  console.log('\n' + bold(yellow('  ╔══════════════════════════════════════════╗')));
  console.log(bold(yellow('  ║  IKIGAI SHELF — SNS Content Generator    ║')));
  console.log(bold(yellow('  ║  生き甲斐を世界に届けよう 🌸               ║')));
  console.log(bold(yellow('  ╚══════════════════════════════════════════╝')));
  console.log(dim(`  Calendar: ${CALENDAR_PATH}`));
  console.log(dim(`  App URL:  ${APP_URL}`));

  if (args.includes('--help') || args.includes('-h')) {
    showHelp();
    return;
  }

  const calendar = loadCalendar();
  console.log(dim(`  Campaign: ${calendar.campaign}`));

  // --stats flag
  if (args.includes('--stats')) {
    displayStats(calendar);
    return;
  }

  // --all flag
  if (args.includes('--all')) {
    displayAll(calendar);
    return;
  }

  // --week <n>
  const weekIdx = args.indexOf('--week');
  if (weekIdx !== -1) {
    const weekNum = parseInt(args[weekIdx + 1], 10);
    if (isNaN(weekNum) || weekNum < 1 || weekNum > 4) {
      console.error(red('\n  ✕ Invalid week number. Use 1–4.\n'));
      process.exit(1);
    }
    displayWeek(calendar, weekNum);
    return;
  }

  // --preview <n>
  const previewIdx = args.indexOf('--preview');
  if (previewIdx !== -1) {
    const previewDays = parseInt(args[previewIdx + 1], 10);
    if (isNaN(previewDays) || previewDays < 1) {
      console.error(red('\n  ✕ Invalid preview count. Use a positive number.\n'));
      process.exit(1);
    }
    displayPreview(calendar, previewDays);
    return;
  }

  // Numeric day argument
  if (args.length > 0 && /^\d+$/.test(args[0])) {
    const dayNum = parseInt(args[0], 10);
    displayDay(calendar, dayNum);
    return;
  }

  // Auto-detect from campaign start date
  const campaignDay = getDayOfCampaign();
  if (campaignDay) {
    console.log(green(`\n  ✓ Campaign Day ${campaignDay} detected (start: ${CAMPAIGN_START_DATE})`));
    displayDay(calendar, campaignDay);
    return;
  }

  // Default: show Day 1 with guidance
  console.log(yellow('\n  ℹ No day specified. Showing Day 1.'));
  console.log(dim('  Tip: Set CAMPAIGN_START_DATE env var for auto day detection.'));
  console.log(dim('  Tip: Run with --help for all options.\n'));
  displayDay(calendar, 1);
}

main();
