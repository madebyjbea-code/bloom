'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { getHabitsForUser, getCurrentWeek, getDayOfWeek, ARCHETYPE_INFO } from '../lib/springProgram';
import { SUGGESTED_HABITS_TO_BUILD, createGoal, getGoals, logGoalInstance, getGoalWeekCount, getWeekStart } from '../lib/goalsTasks';
import { useStore } from '../lib/store';
import { getMoodExpression } from '../lib/avatarMood';
import CommunityFeed from './CommunityFeed';
import CohortPulse from './CohortPulse';
import AvatarCircle from './AvatarCircle';
import ConnectionLogModal from './ConnectionLogModal';
import { getConnections, addConnection } from '../lib/connection';
import PlanPillarModal from './PlanPillarModal';
import { getPlannedTimes, fmtTime, getTodayHow } from '../lib/pillarPlans';
import { getMinimums, syncPillarDay, pullPillarHistory, backfillLocalHistory } from '../lib/pillars';
import { buildAvatarUrl } from '../lib/avatarUrl';
import ProgressStats from './ProgressStats';
import CustomHabitModal from './CustomHabitModal';
import FeedbackModal from './FeedbackModal';
import TabRoadmap from './TabRoadmap';
import TabCourses from './TabCourses';
import TabBadHabits, { RestDayToggle } from './TabBadHabits';
import BadHabitModal from './BadHabitModal';
import QuizAnalytics from './QuizAnalytics';
import TabHabitReview from './TabHabitReview';
import TabRoutinesEnhanced from './TabRoutines';
import TabNourish from './TabNourish';
import TabCompanion from './TabCompanion';
import EnergyModeModal, { ModeEditor } from './EnergyModeModal';
import SleepLogModal from './SleepLogModal';
import WeeklyReflectionModal from './WeeklyReflectionModal';
import { reflectionDueWeek, reflectionWeekForManualOpen, describeSchedule, getWeekStartStr } from '../lib/weeklyReflection';
import DayPlanner from './DayPlanner';
import HealthBreakdownModal from './HealthBreakdownModal';
import { localDateStr } from '../lib/scheduleStorage';
import CalendarConnectionModal from './CalendarConnectionModal';  // if using modal separately
import { getCalendarEvents } from '../lib/calendarIntegration';
import DailySchedulingPrompt from './DailySchedulingPrompt';
// Calendar & scheduling: admin-only beta in the live app (see lib/features.js).
// Everyone gets it once NEXT_PUBLIC_ENABLE_SCHEDULING=true is set in Vercel.
import { canUse, isBetaFor } from '../lib/features';
import { pillarInfo, pillarForHabit, PILLAR_ORDER } from '../lib/habitPillars';
import { getAccessState, isLocked, FREE_TABS } from '../lib/access';
import FreshStartModal from './FreshStartModal';
import AdminPanel from './AdminPanel';
import TabPillarGoals from './TabPillarGoals';
import TodaySteps from './TodaySteps';
import { repeatCount, getRepeatDone, setRepeatDone } from '../lib/pillarGoals';
import RetakeQuiz from './RetakeQuiz';
import { fitHabits, memberResultLabel } from '../lib/quiz';
import { getPlanAnswers, deletePlanAnswers } from '../lib/planAnswers';
import { authFetch, signOutEverywhere } from '../lib/authClient';
import { UpgradeModal, ProgramBanner, FreeBanner, LockedTab, RestingCompanion, PlanSettings } from './AccessUI';
import { saveGoogleCalendarTokens } from '../lib/calendarIntegration';
import { PillarHowSheet } from './PillarHowPicker';


const ROUTINES = {
  morning: {
    label: 'Morning Routine', icon: '🌅', color: '#d4a84a',
    steps: [
      { name: 'Wake & hydrate', duration: 5 },
      { name: 'Morning light outside', duration: 10 },
      { name: 'Breathwork or meditation', duration: 10 },
      { name: 'Protein breakfast', duration: 15 },
      { name: 'Review today\'s habits', duration: 5 },
    ],
  },
  focus: {
    label: 'Deep Focus', icon: '⏱', color: '#7a9e7e',
    steps: [
      { name: 'Clear your space', duration: 5 },
      { name: 'Deep work block', duration: 25 },
      { name: 'Short break — move', duration: 5 },
      { name: 'Deep work block', duration: 25 },
      { name: 'Rest & reflect', duration: 5 },
    ],
  },
  winddown: {
    label: 'Wind-Down', icon: '🌙', color: '#8a7a9e',
    steps: [
      { name: 'Phone away', duration: 2 },
      { name: 'Light stretching', duration: 10 },
      { name: 'Journalling or reading', duration: 15 },
      { name: 'Breathwork', duration: 5 },
      { name: 'Lights off', duration: 3 },
    ],
  },
  movement: {
    label: 'Movement Block', icon: '🏃', color: '#c4a882',
    steps: [
      { name: 'Warm-up', duration: 5 },
      { name: 'Main workout', duration: 30 },
      { name: 'Cool-down & stretch', duration: 10 },
    ],
  },
};

// Green Energy causes. Pledges only for now — swap in real partner names
// once the donation pool and partners are chosen (see the spec).
const PLANET_CAUSES = [
  { name: 'Protecting plants & wildlife', emoji: '🌳' },
  { name: 'Cleaning water sources', emoji: '🌊' },
  { name: 'Equitable healthcare access', emoji: '🏥' },
];
const PLEDGE_NOTE = 'Pledges, not payments yet: no money moves today. When the WELL donation pool starts, a share of revenue is donated each month, split between causes by how the cohort pledged.';

// Shop items — SVG-renderable accessories only
const SHOP_ITEMS = [
  { key: 'bow',           name: 'Floral Bow',    icon: '🎀', cost: 2000,  ge: 0 },
  { key: 'flower_crown',  name: 'Flower Crown',  icon: '🌸', cost: 3500,  ge: 0 },
  { key: 'star_sparkles', name: 'Star Sparkles', icon: '✨', cost: 5000,  ge: 0 },
  { key: 'crown',         name: 'Gold Crown',    icon: '👑', cost: 7500,  ge: 0 },
  { key: 'wings',         name: 'Green Wings',   icon: '🍃', cost: 0,     ge: 500 },
  { key: 'halo',          name: 'Earth Halo',    icon: '🌍', cost: 0,     ge: 800 },
  { key: 'leaf_halo',     name: 'Leaf Halo',     icon: '🌿', cost: 0,     ge: 650 },
];

// Purchasable scenery — pure CSS gradients, no art needed
const SCENES = [
  { key: 'default',       name: 'Default',        gradient: 'linear-gradient(160deg,#e8f0e8,#f0ede8)', emoji: '🌿', cost: 0   },
  { key: 'forest',        name: 'Forest Morning',  gradient: 'linear-gradient(160deg,#c8ddc8,#8aad8a)', emoji: '🌲', cost: 150 },
  { key: 'golden_hour',   name: 'Golden Hour',     gradient: 'linear-gradient(160deg,#f7e0a8,#f0b060)', emoji: '🌅', cost: 150 },
  { key: 'rainy_day',     name: 'Rainy Day',       gradient: 'linear-gradient(160deg,#b8c8d8,#7a8898)', emoji: '🌧️', cost: 150 },
  { key: 'night_sky',     name: 'Night Sky',       gradient: 'linear-gradient(160deg,#1e1e3e,#2a2a5a)', emoji: '🌙', cost: 200 },
  { key: 'snowy_cabin',   name: 'Snowy Cabin',     gradient: 'linear-gradient(160deg,#e8f0f8,#c0d0e0)', emoji: '❄️', cost: 200 },
  { key: 'ocean_dusk',    name: 'Ocean at Dusk',   gradient: 'linear-gradient(160deg,#d8a8c8,#8858a8)', emoji: '🌊', cost: 250 },
  { key: 'spring_bloom',  name: 'Spring Bloom',    gradient: 'linear-gradient(160deg,#f8d8e8,#e8a8c8)', emoji: '🌸', cost: 200 },
  { key: 'autumn_forest', name: 'Autumn Forest',   gradient: 'linear-gradient(160deg,#e8a850,#b86820)', emoji: '🍂', cost: 250 },
];

// Top-level sidebar (5 items). Goals + More expand into sub-tabs below.
// Habits folded into Goals (Dec 2026): they're the baby steps under each
// pillar's goals now. The old 'habits' tab key still opens Goals.
const NAV = [
  { key: 'dashboard', icon: '🌿', label: 'Home' },
  { key: 'goals',     icon: '🎯', label: 'Goals' },
  { key: 'companion', icon: '🌸', label: 'Companion' },
  { key: 'nourish',   icon: '🥗', label: 'Nourish' },
  { key: 'more',      icon: '☰',  label: 'More' },
];

// Sub-tabs revealed by the horizontal SubNav when you're inside a group.
// (Quit habits live at the bottom of the Goals tab, so no separate entry.)
const GROUPS = {
  goals: [
    { key: 'goals',    icon: '🎯', label: 'Goals' },
    { key: 'routines', icon: '⏱', label: 'Routines' },
    { key: 'science',  icon: '🔬', label: 'Why it works' },
  ],
  more: [
    { key: 'planner',   icon: '📅', label: 'Planner', feature: 'scheduling' }, // filtered per user in SubNav
    { key: 'community', icon: '🌱', label: 'Cohort' },
    { key: 'courses',   icon: '📚', label: 'Courses', feature: 'programs' },
    { key: 'planet',    icon: '🌍', label: 'Planet' },
    { key: 'roadmap',   icon: '🗺️', label: 'Roadmap' },
    { key: 'admin',     icon: '🛠️', label: 'Admin', adminOnly: true },  // only the admin account sees this
  ],
};

// Which group (if any) a tab belongs to — drives sidebar highlight + SubNav.
const groupOf = (tabKey) => {
  for (const g of Object.keys(GROUPS)) {
    if (GROUPS[g].some(i => i.key === tabKey)) return g;
  }
  return null;
};

const ADMIN_USER_ID = '3f5a0efe-6932-4821-b7fa-334a8f0bffc3';

function fmt(secs) {
  return `${String(Math.floor(secs/60)).padStart(2,'0')}:${String(secs%60).padStart(2,'0')}`;
}

function toast(msg) {
  const el = document.getElementById('bloom-toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  setTimeout(() => el.classList.remove('show'), 3000);
}

// ── SVG accessory overlays — drawn in code, render over the avatar circle ──
// size prop lets the tile (96px) and companion tab (130px) both use this.
function AvatarAccessoryOverlay({ itemKey, size=130 }) {
  if (!itemKey) return null;
  const overlays = {
    bow: (
      <svg {...{width:size,height:size}} viewBox="0 0 130 130" style={{position:'absolute',inset:0,pointerEvents:'none',zIndex:2}}>
        <path d="M48 30 C44 22 56 18 65 23 C74 18 86 22 82 30 C76 28 70 26 65 23 C60 26 54 28 48 30Z" fill="#e8a8b8"/>
        <path d="M48 30 C44 38 56 40 65 36 C74 40 86 38 82 30 C76 32 70 34 65 36 C60 34 54 32 48 30Z" fill="#e8a8b8"/>
        <circle cx="65" cy="30" r="5" fill="#d4788a"/>
      </svg>
    ),
    flower_crown: (
      <svg {...{width:size,height:size}} viewBox="0 0 130 130" style={{position:'absolute',inset:0,pointerEvents:'none',zIndex:2}}>
        {[[65,10],[50,16],[80,16],[38,28],[92,28]].map(([cx,cy],i)=>(
          <g key={i}>
            <circle cx={cx} cy={cy} r="7" fill="#f8c8a0"/>
            <circle cx={cx} cy={cy} r="3.5" fill="#e8882a"/>
          </g>
        ))}
      </svg>
    ),
    star_sparkles: (
      <svg {...{width:size,height:size}} viewBox="0 0 130 130" style={{position:'absolute',inset:0,pointerEvents:'none',zIndex:2}}>
        {[[12,22,'#f4d03f',14],[112,18,'#f4d03f',12],[8,72,'#a8d8a8',10],[118,68,'#a8d8a8',10],[65,5,'#f4d03f',16],[30,105,'#f4d03f',10],[100,108,'#e8c0d8',10]].map(([x,y,c,s],i)=>(
          <text key={i} x={x} y={y} fontSize={s} fill={String(c)} textAnchor="middle">✦</text>
        ))}
      </svg>
    ),
    crown: (
      <svg {...{width:size,height:size}} viewBox="0 0 130 130" style={{position:'absolute',inset:0,pointerEvents:'none',zIndex:2}}>
        <path d="M42 36 L50 16 L65 28 L80 16 L88 36 Z" fill="#d4af6a"/>
        <rect x="40" y="36" width="50" height="8" rx="2" fill="#c49a50"/>
        <circle cx="50" cy="16" r="4" fill="#f0d080"/>
        <circle cx="65" cy="28" r="4" fill="#f0d080"/>
        <circle cx="80" cy="16" r="4" fill="#f0d080"/>
      </svg>
    ),
    wings: (
      <svg {...{width:size,height:size}} viewBox="0 0 130 130" style={{position:'absolute',inset:0,pointerEvents:'none',zIndex:1}}>
        <path d="M8 72 C-4 52 18 28 42 50 C32 62 26 72 30 82 C20 80 10 78 8 72Z" fill="#8aad8a" opacity="0.75"/>
        <path d="M122 72 C134 52 112 28 88 50 C98 62 104 72 100 82 C110 80 120 78 122 72Z" fill="#8aad8a" opacity="0.75"/>
      </svg>
    ),
    halo: (
      <svg {...{width:size,height:size}} viewBox="0 0 130 130" style={{position:'absolute',inset:0,pointerEvents:'none',zIndex:2}}>
        <ellipse cx="65" cy="16" rx="28" ry="7" fill="none" stroke="#4ecb71" strokeWidth="4" opacity="0.9"/>
      </svg>
    ),
    leaf_halo: (
      <svg {...{width:size,height:size}} viewBox="0 0 130 130" style={{position:'absolute',inset:0,pointerEvents:'none',zIndex:2}}>
        {[0,40,80,120,160,200,240,280,320].map((angle,i)=>{
          const rad=(angle-90)*Math.PI/180;
          const cx=65+60*Math.cos(rad), cy=65+60*Math.sin(rad);
          return <ellipse key={i} cx={cx} cy={cy} rx="5" ry="9" fill="#7ab85a" opacity="0.85" transform={`rotate(${angle},${cx},${cy})`}/>;
        })}
      </svg>
    ),
  };
  return overlays[itemKey] || null;
}

// ── Extracted modals — OUTSIDE Dashboard to prevent remount on every keystroke ──

function ReflModal({ week, refl, setRefl, submitRefl }) {
  return (
    <div style={{position:'fixed',inset:0,background:'rgba(0,0,0,0.5)',display:'flex',alignItems:'center',justifyContent:'center',zIndex:200}}>
      <div style={{background:'white',borderRadius:24,padding:28,width:520,maxWidth:'95vw',maxHeight:'85vh',overflowY:'auto'}}>
        <h2 style={{fontFamily:'Instrument Serif,serif',fontSize:26,marginBottom:6}}>Week {week-1} Reflection ✨</h2>
        <p style={{fontSize:14,color:'#888',marginBottom:20}}>Take a moment before continuing to Week {week}</p>
        {[
          {k:'worked',l:'What worked well?',p:'Share what helped...'},
          {k:'challenging',l:'What was challenging?',p:'What obstacles did you face?'},
        ].map(f=>(
          <div key={f.k} style={{marginBottom:14}}>
            <label style={{display:'block',fontSize:11,fontWeight:600,marginBottom:6,textTransform:'uppercase'}}>{f.l}</label>
            <textarea
              value={refl[f.k]}
              onChange={e=>setRefl(p=>({...p,[f.k]:e.target.value}))}
              placeholder={f.p}
              style={{width:'100%',padding:13,borderRadius:12,border:'1.5px solid #e8e4de',fontSize:14,fontFamily:'DM Sans,sans-serif',minHeight:90,resize:'vertical',outline:'none',color:'#2a2a2a',boxSizing:'border-box'}}
              onFocus={e=>e.target.style.borderColor='#8aad8a'}
              onBlur={e=>e.target.style.borderColor='#e8e4de'}
            />
          </div>
        ))}
        <label style={{display:'block',fontSize:11,fontWeight:600,marginBottom:10,textTransform:'uppercase'}}>Energy Level (1–5)</label>
        <div style={{display:'flex',gap:8,justifyContent:'center',marginBottom:20}}>
          {[1,2,3,4,5].map(n=>(
            <button key={n} type="button" onClick={()=>setRefl(p=>({...p,energy:n}))}
              style={{width:44,height:44,borderRadius:'50%',border:`2px solid ${refl.energy===n?'#8aad8a':'#e8e4de'}`,background:refl.energy===n?'#f3f8f3':'white',cursor:'pointer',fontSize:14,fontWeight:600,color:refl.energy===n?'#8aad8a':'#888'}}>
              {n}
            </button>
          ))}
        </div>
        <button onClick={submitRefl} disabled={!refl.worked||!refl.challenging}
          style={{width:'100%',padding:13,background:!refl.worked||!refl.challenging?'#ccc':'#8aad8a',color:'white',border:'none',borderRadius:12,fontSize:14,fontWeight:600,cursor:'pointer',fontFamily:'DM Sans,sans-serif'}}>
          Continue to Week {week} →
        </button>
      </div>
    </div>
  );
}

// Thresholds required to reach 100% health.
// Shown in the stats modal so users know exactly what to aim for.
const PILLAR_THRESHOLDS = {
  // Minimums come from lib/pillars (per member, defaults 2.5 L / 10 / 15 / 6 h / 1)
  water:       { hit: (v) => v >= getMinimums().water,       label: '2.5L water'        },
  mindfulness: { hit: (v) => v >= getMinimums().mindfulness, label: '10 min mindfulness' },
  movement:    { hit: (v) => v >= getMinimums().movement,    label: '15 min movement'   },
  sleep:       { hit: (v) => v >= getMinimums().sleep,       label: '6+ hours sleep'    },
  connection:  { hit: (v) => v >= getMinimums().connection,  label: '1 connection moment' },
};

const STAT_GOALS = {
  water:       { icon:'💧', label:'Hydration', reward:1, type:'add', min:0,
                 increments:[{amt:0.25,label:'Glass +250ml'},{amt:0.5,label:'Bottle +500ml'}],
                 fmt:(v)=>`${trimNum(v)}L`, hit:PILLAR_THRESHOLDS.water.hit, goalText:'2.5L' },
  mindfulness: { icon:'🧘', label:'Mindfulness', reward:2, type:'add', min:0, exact:true,
                 increments:[{amt:5,label:'+5 min'},{amt:10,label:'+10 min'}],
                 fmt:(v)=>`${trimNum(v)} min`, hit:PILLAR_THRESHOLDS.mindfulness.hit, goalText:'10 min' },
  movement:    { icon:'🏃', label:'Movement', reward:1, type:'add', min:0, exact:true,
                 increments:[{amt:10,label:'+10 min'},{amt:30,label:'+30 min'}],
                 fmt:(v)=>`${v} min`, hit:PILLAR_THRESHOLDS.movement.hit, goalText:'15 min' },
  // Sleep logged via sleep card on Home (SleepLogModal) — not in this modal
  // Connection logged via its own modal (ConnectionLogModal); value = moments today.
  // Rewards health once/day like the others; not yet part of the 100% cap
  // (that changes with the six-pillar restructure).
  connection:  { icon:'🤝', label:'Connection', reward:1, type:'count', min:0,
                 fmt:(v)=>`${v} moment${Number(v)===1?'':'s'}`, hit:(v)=>Number(v)>=1, goalText:'1 moment' },
};
const STAT_ORDER = ['water','mindfulness','movement'];
function trimNum(n){ return Number.isInteger(Number(n)) ? String(Number(n)) : String(Number(Number(n).toFixed(2))); }

const PILL = {
  padding:'8px 14px', borderRadius:99, fontSize:13, fontWeight:600, cursor:'pointer',
  fontFamily:'DM Sans,sans-serif', border:'1.5px solid #b5ceb5', background:'#f3f8f3',
  color:'#3a6a3a', whiteSpace:'nowrap',
};

function StatsLogModal({ manualStats, saveStats, setStatsLogOpen, focusKey = null }) {
  // focusKey = one pillar ('water' | 'mindfulness' | 'movement') → opens just that logger,
  // the same way the sleep card opens its own modal. null = all three (legacy view).
  const keys = focusKey && STAT_GOALS[focusKey] ? [focusKey] : STAT_ORDER;
  const focus = focusKey && STAT_GOALS[focusKey] ? STAT_GOALS[focusKey] : null;
  const today = new Date().toISOString().split('T')[0];
  const val = (k) => Number(manualStats[k] || 0);

  async function applyChange(key, raw) {
    const g = STAT_GOALS[key];
    let v = Math.max(g.min ?? 0, raw);
    if (g.max != null) v = Math.min(g.max, v);
    v = Number(v.toFixed(2));
    await saveStats({ ...manualStats, date: today, [key]: v });
  }

  return (
    <div onClick={()=>setStatsLogOpen(false)} style={{position:'fixed',inset:0,background:'rgba(0,0,0,0.5)',display:'flex',alignItems:'center',justifyContent:'center',zIndex:200}}>
      <div onClick={e=>e.stopPropagation()} style={{background:'white',borderRadius:24,padding:28,width:440,maxWidth:'95vw',maxHeight:'90vh',overflowY:'auto'}}>
        <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:6}}>
          <h2 style={{fontFamily:'Instrument Serif,serif',fontSize:22}}>{focus ? `${focus.icon} ${focus.label}` : <>Today&apos;s wellbeing</>}</h2>
          <button onClick={()=>setStatsLogOpen(false)} style={{width:30,height:30,borderRadius:'50%',border:'1.5px solid #e8e4de',background:'transparent',cursor:'pointer',fontSize:15}}>✕</button>
        </div>
        {/* 100% health requirements — shown in the all-pillars view only */}
        {!focus && <div style={{background:'linear-gradient(135deg,#f3f8f3,#e8f0e8)',border:'1.5px solid #b5ceb5',borderRadius:14,padding:'12px 14px',marginBottom:16}}>
          <div style={{fontSize:11,fontWeight:700,textTransform:'uppercase',letterSpacing:'0.8px',color:'#5a7a5a',marginBottom:8}}>To reach 100% health today</div>
          <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:6}}>
            {[
              {icon:'💧',label:'2.5L water',      k:'water'},
              {icon:'🧘',label:'10 min mindful',  k:'mindfulness'},
              {icon:'🏃',label:'15 min movement', k:'movement'},
            ].map(({icon,label,k})=>{
              const met = PILLAR_THRESHOLDS[k].hit(Number(manualStats[k]||0));
              return (
                <div key={k} style={{display:'flex',alignItems:'center',gap:7,fontSize:12,color:met?'#3a6a3a':'#888'}}>
                  <div style={{width:18,height:18,borderRadius:'50%',background:met?'#8aad8a':'#e8e4de',display:'flex',alignItems:'center',justifyContent:'center',fontSize:10,color:'white',flexShrink:0,fontWeight:700}}>
                    {met?'✓':''}
                  </div>
                  <span style={{fontWeight:met?600:400}}>{icon} {label}</span>
                </div>
              );
            })}
            {(()=>{ const met = PILLAR_THRESHOLDS.sleep.hit(Number(manualStats.sleep||0)); return (
              <div style={{display:'flex',alignItems:'center',gap:7,fontSize:12,color:met?'#3a6a3a':'#888'}}>
                <div style={{width:18,height:18,borderRadius:'50%',background:met?'#8aad8a':'#e8e4de',display:'flex',alignItems:'center',justifyContent:'center',fontSize:10,color:'white',flexShrink:0,fontWeight:700}}>{met?'✓':''}</div>
                <span style={{fontWeight:met?600:400}}>😴 6+ hours — log via sleep card</span>
              </div>
            ); })()}
          </div>
          <div style={{fontSize:11,color:'#7a9a7a',marginTop:10,paddingTop:8,borderTop:'1px solid #c5ddc5'}}>
            + always −5% health if no meals logged in Nourish today
          </div>
        </div>}
        <p style={{fontSize:13,color:'#888',marginBottom:16}}>{focus ? `Target ${focus.goalText} today · earns +${focus.reward} health ❤️ once` : 'Log as you go — each goal earns health ❤️'}</p>
        <div style={{display:'flex',flexDirection:'column',gap:14}}>
          {keys.map(key=>{
            const g = STAT_GOALS[key];
            const v = val(key);
            const done = g.hit(v);
            return (
              <div key={key} style={{border:`1.5px solid ${done?'#8aad8a':'#e8e4de'}`,background:done?'#f8fcf8':'white',borderRadius:16,padding:14,transition:'all 0.2s'}}>
                <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:10}}>
                  <div style={{display:'flex',alignItems:'center',gap:10}}>
                    <div style={{width:34,height:34,borderRadius:10,background:'#f7f3ed',display:'flex',alignItems:'center',justifyContent:'center',fontSize:17,flexShrink:0}}>{g.icon}</div>
                    <div>
                      <div style={{fontSize:13,fontWeight:600,color:'#2a2a2a'}}>{g.label}</div>
                      <div style={{fontSize:11,color:done?'#5a7a5a':'#aaa'}}>Target {g.goalText} for 100%{done?'  ·  ✓':''}</div>
                    </div>
                  </div>
                  <div style={{fontFamily:'Instrument Serif,serif',fontSize:22,color:done?'#5a7a5a':'#1a1a1a'}}>{g.fmt(v)}</div>
                </div>
                <div style={{display:'flex',alignItems:'center',gap:8,flexWrap:'wrap'}}>
                  {g.type==='stepper' ? (
                    <>
                      <button onClick={()=>applyChange(key, v - g.step)} style={{...PILL,width:42,padding:'8px 0',textAlign:'center'}}>−</button>
                      <button onClick={()=>applyChange(key, v + g.step)} style={{...PILL,width:42,padding:'8px 0',textAlign:'center'}}>+</button>
                      <span style={{fontSize:11,color:'#bbb'}}>half-hour steps</span>
                    </>
                  ) : (
                    <>
                      {g.increments.map(inc=>(
                        <button key={inc.label} onClick={()=>applyChange(key, v + inc.amt)} style={PILL}>{inc.label}</button>
                      ))}
                      {g.exact && (
                        <input type="number" inputMode="decimal" placeholder="exact"
                          onKeyDown={e=>{ if(e.key==='Enter' && e.target.value){ applyChange(key, parseFloat(e.target.value)); e.target.value=''; e.target.blur(); } }}
                          onBlur={e=>{ if(e.target.value){ applyChange(key, parseFloat(e.target.value)); e.target.value=''; } }}
                          style={{width:80,padding:'7px 10px',border:'1.5px solid #e8e4de',borderRadius:99,fontSize:13,fontFamily:'DM Sans,sans-serif',outline:'none',color:'#2a2a2a'}} />
                      )}
                    </>
                  )}
                  {v>0 && (
                    <button onClick={()=>applyChange(key, 0)} title="Reset" style={{marginLeft:'auto',width:34,height:34,borderRadius:'50%',border:'1.5px solid #e8e4de',background:'transparent',cursor:'pointer',fontSize:14,color:'#aaa',flexShrink:0}}>↺</button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        <p style={{fontSize:11,color:'#bbb',textAlign:'center',marginTop:16}}>Each goal rewards health once per day. Resetting keeps what you already earned.</p>
      </div>
    </div>
  );
}

function NotionSyncCard({ toast }) {
  const [status, setStatus] = useState('idle'); // idle | loading | done | error
  const [result, setResult] = useState(null);

  async function runSync() {
    setStatus('loading');
    setResult(null);
    try {
      // NOTE: uses a NEXT_PUBLIC_ copy of the sync secret so this button can
      // call the route directly from the browser. That means the secret is
      // visible in the client bundle to anyone who inspects it — consistent
      // with this app's existing security model (permissive RLS, gating done
      // at the component level, no real auth layer) rather than a new
      // weaker pattern. The route itself is unchanged and still works via
      // the plain URL + server-side NOTION_SYNC_SECRET for manual/cron use.
      const secret = process.env.NEXT_PUBLIC_NOTION_SYNC_SECRET;
      const res = await fetch(`/api/admin/sync-notion?secret=${encodeURIComponent(secret || '')}`);
      const data = await res.json();
      if (data.ok) {
        setStatus('done');
        setResult(data);
        toast('✅ Notion sync complete');
      } else {
        setStatus('error');
        setResult(data);
        toast('⚠️ Sync failed — see details below');
      }
    } catch (e) {
      setStatus('error');
      setResult({ error: 'Network error', notionError: String(e) });
      toast('⚠️ Sync failed — see details below');
    }
  }

  return (
    <div style={{background:'white',border:'1.5px solid #e8e4de',borderRadius:20,padding:'18px 20px',marginBottom:16}}>
      <div style={{fontSize:10,fontWeight:600,textTransform:'uppercase',letterSpacing:'1.2px',color:'#888',marginBottom:10}}>Notion Library (admin)</div>
      <p style={{fontSize:12,color:'#888',marginBottom:14,lineHeight:1.5}}>Pulls your Virtual Pantry and published recipes from Notion into the app.</p>
      <button onClick={runSync} disabled={status==='loading'}
        style={{width:'100%',padding:'11px',borderRadius:10,border:'none',background:status==='loading'?'#c8ddc8':'#5a7a5a',color:'white',fontWeight:600,fontSize:13,cursor:status==='loading'?'default':'pointer',fontFamily:'DM Sans,sans-serif'}}>
        {status==='loading' ? 'Syncing…' : '🔄 Sync Notion Library'}
      </button>
      {status==='done' && result && (
        <div style={{marginTop:12,fontSize:12,color:'#5a7a5a',lineHeight:1.7}}>
          🌿 Pantry: {result.pantry?.synced}/{result.pantry?.total} synced<br/>
          📖 Recipes: {result.recipes?.synced}/{result.recipes?.total} synced
          {result.recipes?.skippedNotPublished > 0 && <> · {result.recipes.skippedNotPublished} not yet published</>}
        </div>
      )}
      {status==='error' && result && (
        <div style={{marginTop:12,fontSize:12,color:'#a04040',lineHeight:1.6,wordBreak:'break-word'}}>
          {result.notionError || result.error || 'Unknown error'}
        </div>
      )}
    </div>
  );
}

function StreakHistoryModal({ habit, streakData, onClose }) {
  if (!habit) return null;
  const current = streakData?.current_streak || 0;
  const longest = streakData?.longest_streak || 0;
  const lastCompleted = streakData?.last_completed || 'Never';

  return (
    <div onClick={onClose} style={{position:'fixed',inset:0,background:'rgba(0,0,0,0.5)',display:'flex',alignItems:'center',justifyContent:'center',zIndex:200}}>
      <div onClick={e=>e.stopPropagation()} style={{background:'white',borderRadius:24,padding:28,width:460,maxWidth:'95vw',maxHeight:'85vh',overflowY:'auto'}}>
        <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:18}}>
          <div>
            <h2 style={{fontFamily:'Instrument Serif,serif',fontSize:24,marginBottom:4}}>{habit.emoji} {habit.name}</h2>
            <p style={{fontSize:13,color:'#888'}}>Streak History</p>
          </div>
          <button onClick={onClose} style={{width:30,height:30,borderRadius:'50%',border:'1.5px solid #e8e4de',background:'transparent',cursor:'pointer',fontSize:15}}>✕</button>
        </div>
        <div style={{display:'grid',gridTemplateColumns:'repeat(2,1fr)',gap:12,marginBottom:24}}>
          <div style={{background:'#f3f8f3',border:'1.5px solid #8aad8a',borderRadius:16,padding:18,textAlign:'center'}}>
            <div style={{fontSize:11,fontWeight:600,textTransform:'uppercase',letterSpacing:1,color:'#5a7a5a',marginBottom:8}}>Current Streak</div>
            <div style={{fontFamily:'Syne,sans-serif',fontSize:32,fontWeight:700,color:'#8aad8a',marginBottom:4}}>{current}</div>
            <div style={{fontSize:12,color:'#888'}}>days</div>
          </div>
          <div style={{background:'#fdf8ed',border:'1.5px solid #d4af6a',borderRadius:16,padding:18,textAlign:'center'}}>
            <div style={{fontSize:11,fontWeight:600,textTransform:'uppercase',letterSpacing:1,color:'#c4a882',marginBottom:8}}>Longest Streak</div>
            <div style={{fontFamily:'Syne,sans-serif',fontSize:32,fontWeight:700,color:'#d4af6a',marginBottom:4}}>{longest}</div>
            <div style={{fontSize:12,color:'#888'}}>days</div>
          </div>
        </div>
        <div style={{background:'#f7f3ed',borderRadius:14,padding:16,marginBottom:18}}>
          <div style={{fontSize:11,fontWeight:600,textTransform:'uppercase',letterSpacing:1,color:'#888',marginBottom:10}}>Last Completed</div>
          <div style={{fontSize:14,fontWeight:500,color:'#2a2a2a'}}>{lastCompleted==='Never'?'Not yet completed':new Date(lastCompleted).toLocaleDateString('en-GB',{weekday:'long',year:'numeric',month:'long',day:'numeric'})}</div>
        </div>
        {longest > 0 && (
          <div style={{background:'linear-gradient(135deg,#f3f8f3,#e8f0e8)',borderRadius:14,padding:16,border:'1px solid #b5ceb5'}}>
            <div style={{fontSize:11,fontWeight:600,textTransform:'uppercase',letterSpacing:1,color:'#5a7a5a',marginBottom:8}}>Milestones</div>
            <div style={{display:'flex',flexDirection:'column',gap:8}}>
              {[{days:7,emoji:'🔥',label:'Week Warrior'},{days:14,emoji:'⚡',label:'Fortnight Force'},{days:21,emoji:'🌟',label:'Habit Formed'},{days:30,emoji:'🏆',label:'Month Master'},{days:60,emoji:'💎',label:'Diamond Streak'},{days:90,emoji:'👑',label:'Legend Status'}].map(m=>{
                const achieved=longest>=m.days;
                return(
                  <div key={m.days} style={{display:'flex',alignItems:'center',gap:10,padding:'8px 12px',background:achieved?'white':'transparent',borderRadius:10,border:achieved?'1px solid #b5ceb5':'1px dashed #e8e4de'}}>
                    <span style={{fontSize:20,opacity:achieved?1:0.3}}>{m.emoji}</span>
                    <div style={{flex:1}}>
                      <div style={{fontSize:13,fontWeight:600,color:achieved?'#5a7a5a':'#aaa'}}>{m.label}</div>
                      <div style={{fontSize:11,color:'#888'}}>{m.days} days</div>
                    </div>
                    {achieved&&<div style={{fontSize:11,fontWeight:700,color:'#8aad8a'}}>✓</div>}
                  </div>
                );
              })}
            </div>
          </div>
        )}
        <button onClick={onClose} style={{width:'100%',marginTop:20,padding:13,background:'#8aad8a',color:'white',border:'none',borderRadius:12,fontSize:14,fontWeight:600,cursor:'pointer',fontFamily:'DM Sans,sans-serif'}}>
          Close
        </button>
      </div>
    </div>
  );
}

function SustainUnlockModal({ onClose }) {
  return (
    <div onClick={onClose} style={{position:'fixed',inset:0,background:'rgba(0,0,0,0.7)',display:'flex',alignItems:'center',justifyContent:'center',zIndex:250}}>
      <div onClick={e=>e.stopPropagation()} style={{background:'linear-gradient(135deg,#f3f8f3,#e8f0e8)',borderRadius:24,padding:36,width:520,maxWidth:'95vw',textAlign:'center',border:'2px solid #8aad8a',boxShadow:'0 8px 32px rgba(90,122,90,0.3)'}}>
        <div style={{fontSize:48,marginBottom:16}}>🌟</div>
        <h2 style={{fontFamily:'Instrument Serif,serif',fontSize:28,marginBottom:12,color:'#1a1a1a'}}>Sustain Mode Unlocked!</h2>
        <p style={{fontSize:15,color:'#5a7a5a',lineHeight:1.7,marginBottom:24}}>
          You&apos;ve completed your 4-week wellness foundation! Your baseline is built. Now it&apos;s time to sustain what you&apos;ve created.
        </p>
        <div style={{background:'white',borderRadius:16,padding:20,marginBottom:24,textAlign:'left'}}>
          <div style={{fontSize:11,fontWeight:600,textTransform:'uppercase',letterSpacing:1,color:'#888',marginBottom:14}}>What&apos;s Next</div>
          <div style={{display:'flex',flexDirection:'column',gap:12}}>
            {[
              {icon:'✅',text:'Keep tracking your Week 4 habits — they\'re your core stack now'},
              {icon:'➕',text:'Add custom habits anytime to expand your routine'},
              {icon:'🔥',text:'Build streaks and earn rewards indefinitely'},
              {icon:'🌍',text:'Continue generating Green Energy for the planet'},
            ].map((item,i)=>(
              <div key={i} style={{display:'flex',alignItems:'flex-start',gap:10}}>
                <span style={{fontSize:18,flexShrink:0}}>{item.icon}</span>
                <span style={{fontSize:13,color:'#444',lineHeight:1.6}}>{item.text}</span>
              </div>
            ))}
          </div>
        </div>
        <button onClick={onClose} style={{width:'100%',padding:14,background:'linear-gradient(135deg,#8aad8a,#5a7a5a)',color:'white',border:'none',borderRadius:12,fontSize:15,fontWeight:600,cursor:'pointer',fontFamily:'DM Sans,sans-serif',boxShadow:'0 4px 14px rgba(90,122,90,0.3)'}}>
          Continue Building 🌱
        </button>
      </div>
    </div>
  );
}

function HabitIntroModal({ onClose }) {
  return (
    <div onClick={onClose} style={{position:'fixed',inset:0,background:'rgba(0,0,0,0.7)',display:'flex',alignItems:'center',justifyContent:'center',zIndex:250}}>
      <div onClick={e=>e.stopPropagation()} style={{background:'linear-gradient(135deg,#f3f8f3,#e8f0e8)',borderRadius:24,padding:36,width:520,maxWidth:'95vw',textAlign:'center',border:'2px solid #8aad8a',boxShadow:'0 8px 32px rgba(90,122,90,0.3)'}}>
        <div style={{fontSize:48,marginBottom:16}}>🌿</div>
        <h2 style={{fontFamily:'Instrument Serif,serif',fontSize:26,marginBottom:12,color:'#1a1a1a'}}>How habits work here</h2>
        <p style={{fontSize:14,color:'#5a7a5a',lineHeight:1.7,marginBottom:22}}>
          WELL treats habits as something you earn, not something you're assigned.
        </p>
        <div style={{background:'white',borderRadius:16,padding:20,marginBottom:22,textAlign:'left'}}>
          <div style={{display:'flex',flexDirection:'column',gap:16}}>
            {[
              {icon:'🌱',title:'Start with a frequency',text:'Every new habit begins by setting a weekly target — 3x a week, daily, whatever fits your life right now. No pressure to go all-in from day one.'},
              {icon:'📈',title:'Prove it on your own terms',text:'Research puts habit formation at 18–254 days, averaging around 66. Hit your target consistently and the habit graduates — it becomes part of who you are.'},
              {icon:'↩️',title:'Slip without guilt',text:"Miss a week? The habit quietly goes back to building mode, ready to re-earn. Nothing resets your history. Nothing punishes you. It's just honest about where things stand."},
            ].map((item,i)=>(
              <div key={i} style={{display:'flex',alignItems:'flex-start',gap:12}}>
                <span style={{fontSize:20,flexShrink:0}}>{item.icon}</span>
                <div>
                  <div style={{fontSize:13,fontWeight:600,color:'#2a2a2a',marginBottom:2}}>{item.title}</div>
                  <div style={{fontSize:12.5,color:'#666',lineHeight:1.6}}>{item.text}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
        <button onClick={onClose} style={{width:'100%',padding:14,background:'linear-gradient(135deg,#8aad8a,#5a7a5a)',color:'white',border:'none',borderRadius:12,fontSize:15,fontWeight:600,cursor:'pointer',fontFamily:'DM Sans,sans-serif',boxShadow:'0 4px 14px rgba(90,122,90,0.3)'}}>
          Got it 🌱
        </button>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const [tab, setTab]               = useState('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(
    typeof window !== 'undefined' ? window.innerWidth > 768 : true
  );
  const [shopOpen, setShopOpen]     = useState(false);
  const [suggestedHabits, setSuggestedHabits] = useState([]); // Home "Build Toward" section
  const [linkedGoalsByHabitKey, setLinkedGoalsByHabitKey] = useState({}); // habit_key -> goal row, for habits currently being re-proven
  const [linkedGoalWeekCounts, setLinkedGoalWeekCounts] = useState({}); // goal id -> count logged this week
  const [goalsLoggedToday, setGoalsLoggedToday]     = useState(() => {
    // Persist which goals were logged today so page refresh doesn't reset progress
    try {
      const today = new Date().toISOString().split('T')[0];
      const raw = JSON.parse(localStorage.getItem('bloom-goals-today') || '{}');
      return new Set(raw[today] || []);
    } catch { return new Set(); }
  });
  const [companionView, setCompanionView] = useState('companion'); // 'companion' | 'decorate'
  const [donateOpen, setDonateOpen] = useState(false);
  const [reflOpen, setReflOpen]     = useState(false);
  const [refl, setRefl]             = useState({ worked:'', challenging:'', energy:3 });
  const [inventory, setInventory]   = useState([]);
  const [loading, setLoading]       = useState(true);
  const [week, setWeek]             = useState(1);
  const [day, setDay]               = useState(1);
  const [customHabitOpen, setCustomHabitOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen]       = useState(false);
  const [connectionOpen, setConnectionOpen] = useState(false);
  const [planPillar, setPlanPillar] = useState(null); // { key, label, icon } → "＋ Plan it" sheet
  const [howFor, setHowFor] = useState(null); // { key, label, icon, then } — the "how today?" sheet
function askHow(key, label, icon, then) { setHowFor({ key, label, icon, then }); }
  const [autoRoutine, setAutoRoutine] = useState(null); // { key, t } handed to the Routines tab
  const [planTick, setPlanTick] = useState(0); // bumps when a plan changes so the cards redraw
  const [progressOpen, setProgressOpen] = useState(false); // Progress view — the reflection summary, any week
  const [connToday, setConnToday] = useState(() => { try { return getConnections(); } catch { return []; } });
  const [statsLogOpen, setStatsLogOpen] = useState(false); // false | true (all pillars) | 'water' | 'mindfulness' | 'movement'
  const [healthInfoOpen, setHealthInfoOpen] = useState(false);
  const [manualStats, setManualStats] = useState(() => {
    try {
      const stored = localStorage.getItem('bloom-daily-stats');
      const parsed = stored ? JSON.parse(stored) : {};
      const today = new Date().toISOString().split('T')[0];
      return parsed.date === today ? parsed : { date: today };
    } catch { return { date: new Date().toISOString().split('T')[0] }; }
  });

  const [ownedScenes, setOwnedScenes] = useState(() => {
    try { return JSON.parse(localStorage.getItem('bloom-owned-scenes') || '["default"]'); } catch { return ['default']; }
  });
  const [tapState, setTapState] = useState(() => {
    try {
      const s = JSON.parse(localStorage.getItem('bloom-love-taps') || '{}');
      const THREE_HOURS = 3 * 60 * 60 * 1000;
      if (!s.windowStart || (Date.now() - s.windowStart) >= THREE_HOURS) return { windowStart: Date.now(), count: 0 };
      return s;
    } catch { return { windowStart: Date.now(), count: 0 }; }
  });

  const [routineFreqs, setRoutineFreqs] = useState(() => {
    try { return JSON.parse(localStorage.getItem('bloom-routine-freqs') || '{}'); } catch { return {}; }
  });
  const [routineLog, setRoutineLog] = useState(() => {
    try { return JSON.parse(localStorage.getItem('bloom-routine-log') || '{}'); } catch { return {}; }
  });

  const [selectedDay, setSelectedDay] = useState(null);
  const [dayStats, setDayStats]       = useState(null);
  const [dayStatsLoading, setDayStatsLoading] = useState(false);
  const [streaks, setStreaks]         = useState({});
  const [removedHabits, setRemovedHabits] = useState(() => {
    try { return JSON.parse(localStorage.getItem('bloom-removed-habits') || '[]'); } catch { return []; }
  });
  const [weeklyData, setWeeklyData]   = useState({});
  const [streakHistoryOpen, setStreakHistoryOpen] = useState(false);
  const [streakHistoryHabit, setStreakHistoryHabit] = useState(null);
  const [sustainMode, setSustainMode] = useState(false);
  const [sustainUnlockOpen, setSustainUnlockOpen] = useState(false);
  const [habitIntroOpen, setHabitIntroOpen] = useState(false);
  const [badHabitOpen, setBadHabitOpen] = useState(false);
  const [modeEditorOpen, setModeEditorOpen] = useState(false);
  const [backlogOpen, setBacklogOpen] = useState(false);
  const [backlogDate, setBacklogDate] = useState(null);
  const [backlogCompletions, setBacklogCompletions] = useState([]); // habit_keys completed on backlogDate
  const [backlogLoading, setBacklogLoading] = useState(false);
  const [backlogBadLogs, setBacklogBadLogs] = useState({}); // { habitKey: { did_it, amount, failed } } for backlogDate
  const [sleepLogOpen, setSleepLogOpen] = useState(false);
  const [sleepEditEntry, setSleepEditEntry] = useState(null);
  const [todaySleep, setTodaySleep] = useState(null); // latest sleep_logs entry for display
  const [weekSleepEntries, setWeekSleepEntries] = useState([]);
  const [weeklyReflOpen, setWeeklyReflOpen] = useState(false);
  const [reflScheduleSetup, setReflScheduleSetup] = useState(false); // show schedule picker first
  const [reflWeek, setReflWeek] = useState(null);         // which Mon–Sun week the open reflection covers
  const [reflAuto, setReflAuto] = useState(false);        // opened by the schedule (vs the button)
  const [reflSchedule, setReflSchedule] = useState(() => {
    try { return JSON.parse(localStorage.getItem('bloom-reflection-schedule') || 'null'); } catch { return null; }
  });

  const [routine, setRoutine]   = useState(null);
  const [rStep, setRStep]       = useState(0);
  const [rSecs, setRSecs]       = useState(0);
  const [rRunning, setRRunning] = useState(false);
  const rTimer                  = useRef(null);

  const userId        = useStore(s=>s.userId);
  const name          = useStore(s=>s.name);
  const archetypeKey  = useStore(s=>s.archetypeKey);
  const archetypeName = useStore(s=>s.archetypeName);
  const archetypeIcon = useStore(s=>s.archetypeIcon);
  const chronotype    = useStore(s=>s.chronotype);
  const lvl           = useStore(s=>s.lifestyleLevel);
  const avEmoji       = useStore(s=>s.avatarEmoji);
  const health        = useStore(s=>s.health);
  const coins         = useStore(s=>s.coins);
  const ge            = useStore(s=>s.greenEnergy);
  const level         = useStore(s=>s.level);
  const habits        = useStore(s=>s.habits);
  const done          = useStore(s=>s.completedToday);
  const setStats      = useStore(s=>s.setStats);
  const setHabits     = useStore(s=>s.setHabits);
  const toggleH       = useStore(s=>s.toggleHabit);
  const customHabits  = useStore(s=>s.customHabits);
  const checkDailyReset = useStore(s=>s.checkDailyReset);
  const checkBadHabitDailyReset = useStore(s=>s.checkBadHabitDailyReset);
  const applyDailyDecay  = useStore(s=>s.applyDailyDecay);
  const lastDecayDate    = useStore(s=>s.lastDecayDate);
  const energyMode          = useStore(s=>s.energyMode);
  const habitsByMode        = useStore(s=>s.habitsByMode);
  const energyModeSetupDone = useStore(s=>s.energyModeSetupDone);
  const avatarSkin      = useStore(s=>s.avatarSkin);
  const avatarHair      = useStore(s=>s.avatarHair);
  const avatarHairColor = useStore(s=>s.avatarHairColor);
  const avatarEyes      = useStore(s=>s.avatarEyes);
  const avatarMouth     = useStore(s=>s.avatarMouth);
  const avatarAccessory = useStore(s=>s.avatarAccessory);
  const avatarBg        = useStore(s=>s.avatarBg);
  const avatarScene     = useStore(s=>s.avatarScene);
  const setAvatarScene  = useStore(s=>s.setAvatarScene);
  const isRestDayToday  = useStore(s=>s.isRestDayToday);
  const badHabitLogsToday = useStore(s=>s.badHabitLogsToday);
  const badHabits       = useStore(s=>s.badHabits);

  const isAdmin = userId === ADMIN_USER_ID;
  const canSchedule = canUse('scheduling', userId);      // admin-only until launched
  const schedulingBeta = isBetaFor('scheduling', userId); // admin sees a "beta" tag

  // ── Product ladder: free / program / premium (see lib/access.ts) ──
  // null while loading → treated as full access so nothing flickers locked.
  const [access, setAccess] = useState(null);
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const loadAccess = useCallback(()=>{ getAccessState(userId, isAdmin).then(setAccess).catch(()=>{}); }, [userId, isAdmin]);
  useEffect(()=>{ loadAccess(); }, [loadAccess]);
  const isFree = access?.tier === 'free';
  const openUpgrade = ()=>setUpgradeOpen(true);

  // The member's quiz result ("Flex, in a changing season"); older members see
  // their archetype translated until they retake the quiz.
  const [resultLabel, setResultLabel] = useState(null);
  const [quizStyle, setQuizStyle] = useState(null); // rooted / flex / intuitive, for goal suggestions
  const [retakeOpen, setRetakeOpen] = useState(false);
  const archBase = (archetypeKey && ARCHETYPE_INFO[archetypeKey])
    ? ARCHETYPE_INFO[archetypeKey]
    : { name: archetypeName||'Wellness Journey', icon: archetypeIcon||'🌿' };
  const arch = resultLabel ? { name: resultLabel, icon: '🌿' } : archBase;

  const lvMap = { foundation:'Foundation', building:'Building', optimization:'Optimisation' };

  function removeHabit(habitKey){
    const updated=[...removedHabits, habitKey];
    setRemovedHabits(updated);
    localStorage.setItem('bloom-removed-habits', JSON.stringify(updated));
    toast('Saved for later. Bring it back from Saved for later on Home or Goals');
  }

  function restoreHabit(habitKey){
    const updated=removedHabits.filter(k=>k!==habitKey);
    setRemovedHabits(updated);
    localStorage.setItem('bloom-removed-habits', JSON.stringify(updated));
    toast('✅ Back in your plan');
  }

  async function releaseHabitFromCard(habitKey, goalId){
    if(goalId){
      const { error } = await supabase.from('goals').update({ status: 'archived' }).eq('id', goalId);
      if(error){ toast('Could not release — try again'); return; }
    }
    const updated=[...removedHabits, habitKey];
    setRemovedHabits(updated);
    localStorage.setItem('bloom-removed-habits', JSON.stringify(updated));
    setLinkedGoalsByHabitKey(prev=>{ const n={...prev}; delete n[habitKey]; return n; });
    toast('Saved for later. Bring it back from Saved for later on Home or Goals');
  }

  // "Start fresh → empty list": program habits hidden until they pick some again
  const [blankSlate, setBlankSlate] = useState(()=>{ try{ return localStorage.getItem('bloom-blank-slate')==='1'; }catch{ return false; } });
  const [freshOpen, setFreshOpen] = useState(false);
  const baseHabits = blankSlate ? [] : habits.filter(h => !removedHabits.includes(h.key));
  // Released custom steps wait in Saved for later too
  const activeCustomHabits = customHabits.filter(h => !removedHabits.includes(h.key));
  // Everything released from the plan, for the Saved for later list
  const savedForLater = [...habits, ...customHabits].filter(h => removedHabits.includes(h.key));
  const allHabits = (() => {
    if (!energyModeSetupDone || !energyMode || !habitsByMode) return [...baseHabits, ...activeCustomHabits];
    const modeKeys = habitsByMode[energyMode] || [];
    const filtered = baseHabits.filter(h => modeKeys.includes(h.key));
    // Defensive fallback — if the mode's saved habit stack has gone stale
    // (e.g. this week's habits carry different keys than whenever Energy
    // Mode was set up), never silently render zero habits. Show the full
    // base list instead of an empty screen.
    return (filtered.length > 0 ? filtered : baseHabits).concat(activeCustomHabits);
  })();
  // Routines in a shape the day planner understands (duration = sum of steps)
  const routineList = Object.entries(ROUTINES).map(([key,r])=>({ key, label:r.label, icon:r.icon, color:r.color, duration:r.steps.reduce((a,st)=>a+st.duration,0) }));

  // Progress: normal habits from done[], re-proving habits by frequency-aware check
  //   daily (7x/week): logged today counts as done
  //   sub-daily:       on track for the week counts as done
  //                    (logsThisWeek >= target × daysElapsed/7, min 1)
  const dayOfWeek = new Date().getDay(); // 0=Sun … 6=Sat
  const daysElapsed = dayOfWeek === 0 ? 7 : dayOfWeek; // days into current week
  const reProvingDoneCount = allHabits.filter(h => {
    const lg = linkedGoalsByHabitKey[h.key];
    if (!lg || lg.state !== 'goal') return false;
    const target = lg.weekly_target || 1;
    const logsThisWeek = linkedGoalWeekCounts[lg.id] || 0;
    if (target >= 7) {
      // Daily habit — did they log today?
      return goalsLoggedToday.has(lg.id);
    } else {
      // Sub-daily — are they on track proportionally?
      const expectedSoFar = Math.max(1, Math.round(target * daysElapsed / 7));
      return logsThisWeek >= expectedSoFar;
    }
  }).length;
  const doneCount = done.filter(k => !linkedGoalsByHabitKey[k]).length + reProvingDoneCount;
  const pct = allHabits.length>0 ? Math.round((doneCount/allHabits.length)*100) : 0;
  const mood = health>70 ? 'Thriving · Streak bonus 🔥' : health>40 ? 'Building momentum 💪' : 'Needs care 🌱';
  const equipped = inventory.find(i=>i.equipped);

  useEffect(()=>{
    checkDailyReset();
    checkBadHabitDailyReset();
    if(userId){ load(); loadInv(); loadStreaks(); loadWeeklyData(); loadBadHabitsFromDb(); loadSuggestedHabits(); loadLinkedGoals(); }
  },[userId]);

  // Re-check suggestions + re-proving state every time Home is actually
  // viewed — not just once per session. Without this, adopting a suggestion
  // from the Goals tab (or anywhere else) never gets reflected back here,
  // since nothing else ever tells this list to recompute.
  useEffect(()=>{
    if(userId && tab==='dashboard'){ loadSuggestedHabits(); loadLinkedGoals(); checkReflectionDue(); }
  },[tab, userId]);

  // Cohort Pulse: share today's covered pillars (keys only — no amounts or
  // notes) so the Pulse can show anonymous counts. Only sends on change.
  const lastCheckinSig = useRef('');
  useEffect(()=>{
    if(!userId) return;
    const covered = pillarStatus().filter(p=>p.met).map(p=>p.key);
    const d = new Date().toISOString().split('T')[0];
    const sig = `${d}|${covered.join(',')}`;
    if(!covered.length || sig===lastCheckinSig.current) return;
    lastCheckinSig.current = sig;
    (async()=>{ try {
      await supabase.from('pillar_checkins').upsert({ user_id:userId, date:d, pillars:covered, covered:covered.length, updated_at:new Date().toISOString() }, { onConflict:'user_id,date' });
    } catch {} })();
  },[userId, manualStats, connToday, todaySleep, tab]);

  // Handle Google Calendar OAuth callback — tokens arrive in the URL after connecting.
  // Saves them, then reloads a clean URL so the day planner fetches fresh events.
  useEffect(()=>{
    const params=new URLSearchParams(window.location.search);
    const accessToken=params.get('access_token');
    const refreshToken=params.get('refresh_token');
    if(accessToken && userId){
      saveGoogleCalendarTokens(userId, accessToken, refreshToken || undefined).then(()=>{
        window.location.replace(window.location.pathname);
      });
    }
  },[userId]);

  // ── Award health when a self-care goal is reached (once/day per stat) ──
  // Full marks = all six pillars. These five are logged on Home; the sixth
  // (Nourish = a meal logged) is the separate −5 below.
  const CORE_PILLARS = ['water', 'mindfulness', 'movement', 'sleep', 'connection'];

  function corePillarsCap(stats) {
    // Step 1: pillars determine the base ceiling (90 or 100)
    const allPillarsMet = CORE_PILLARS.every(k => PILLAR_THRESHOLDS[k].hit(Number(stats[k] || 0)));
    const pillarCap = allPillarsMet ? 100 : 90;

    // Step 2: nourish is always an independent -5% if nothing logged today,
    // regardless of whether pillars are met or not.
    let nourishLogged = false;
    try {
      const today = new Date().toISOString().split('T')[0];
      const foods = JSON.parse(localStorage.getItem('bloom-nourish-foods') || '{}');
      const todayFoods = foods[today] || [];
      const all = JSON.parse(localStorage.getItem('bloom-nourish') || '{}');
      const todayData = all[today] || {};
      nourishLogged = todayFoods.length > 0 || (todayData.categories || []).length > 0;
    } catch {}

    return nourishLogged ? pillarCap : Math.max(0, pillarCap - 5);
    // Examples:
    //   pillars met + nourish logged     → 100%
    //   pillars met + no nourish         →  95%
    //   pillars not met + nourish logged →  90%
    //   pillars not met + no nourish     →  85%
  }

  function getPillarStatus(stats) {
    // Returns array of { key, label, threshold, met, value } for display in modal
    return CORE_PILLARS.map(k => ({
      key: k,
      icon: STAT_GOALS[k].icon,
      label: STAT_GOALS[k].label,
      threshold: PILLAR_THRESHOLDS[k].label,
      met: PILLAR_THRESHOLDS[k].hit(Number(stats[k] || 0)),
      value: STAT_GOALS[k].fmt(Number(stats[k] || 0)),
    }));
  }

  async function awardStatHealth(stats) {
    const awarded = { ...(stats.awarded || {}) };
    let gained = 0;
    const labels = [];
    for (const key of Object.keys(STAT_GOALS)) {
      const v = stats[key];
      if (v != null && !awarded[key] && STAT_GOALS[key].hit(v)) {
        awarded[key] = true;
        gained += STAT_GOALS[key].reward;
        labels.push(STAT_GOALS[key].label);
      }
    }
    if (!gained) return stats;
    // Cap at 90 unless all pillars have been recorded today
    const cap = corePillarsCap(stats);
    const nh = Math.min(cap, health + gained);
    setStats({ health: nh });
    if (userId) {
      try { await supabase.from('user_stats').update({ health: nh }).eq('user_id', userId); } catch {}
    }
    toast(labels.length === 1
      ? `${labels[0]} goal reached · +${gained} health ❤️`
      : `${labels.length} goals reached · +${gained} health ❤️`);
    // If they just hit 99 with all habits done, nudge them to log pillars
    if (cap <= 90) {
      setTimeout(() => toast('💡 Cover all 6 pillars to unlock health above 90% — tap your avatar for what’s left'), 2500);
    } else if (cap === 95) {
      setTimeout(() => toast('🍽️ Log a meal in Nourish to reach 100% health'), 2500);
    }
    return { ...stats, awarded };
  }

  // Connection moments changed → keep today's stats + history log in step
  async function onConnectionsChanged(list){
    setConnToday(list);
    await saveStats({ ...manualStats, connection: list.length }, list);
  }

  // ── One place that saves today's pillar amounts: health reward, today's
  // stats, the date-keyed history (reflection/progress) and Supabase
  // (pillar_daily, so it follows you to a new device).
  async function saveStats(updated, connectionList = null){
    const today = new Date().toISOString().split('T')[0];
    const afterAward = await awardStatHealth({ ...updated, date: today });
    setManualStats(afterAward);
    const pick = {};
    ['water','mindfulness','movement','sleep','connection'].forEach(k=>{ if(afterAward[k]!=null) pick[k]=afterAward[k]; });
    let meals = 0;
    try {
      localStorage.setItem('bloom-daily-stats', JSON.stringify(afterAward));
      const log = JSON.parse(localStorage.getItem('bloom-daily-stats-log') || '{}');
      log[today] = { ...(log[today]||{}), ...pick };
      localStorage.setItem('bloom-daily-stats-log', JSON.stringify(log));
      const foods = (JSON.parse(localStorage.getItem('bloom-nourish-foods')||'{}')[today])||[];
      meals = new Set(foods.map(f=>f.mealId||f.meal||f.id)).size;
    } catch {}
    syncPillarDay(userId, today, pick, { connection: connectionList || getConnections(), nourish: meals });
    return afterAward;
  }

  // Add to a pillar from elsewhere (a routine step finished, a goal habit…)
  async function bumpPillar(key, amount, step=null){
    if(!amount) return;
    if(key==='connection'){
      const c = step?.connection || { kind:'self', type:'other' };
      const list = addConnection({ kind:c.kind, type:c.type, note: c.type==='other' ? (step?.name || 'From a routine') : '' });
      await onConnectionsChanged(list);
      return;
    }
    const cur = Number(manualStats[key]||0);
    await saveStats({ ...manualStats, [key]: Number((cur + Number(amount)).toFixed(2)) });
  }

  // ── Show yourself some love tap mechanic ──
  async function handleLoveTap(e) {
    const THREE_HOURS = 3 * 60 * 60 * 1000;
    const now = Date.now();
    let current = tapState;
    if ((now - current.windowStart) >= THREE_HOURS) current = { windowStart: now, count: 0 };
    if (current.count >= 10) {
      const minsLeft = Math.ceil((THREE_HOURS - (now - current.windowStart)) / 60000);
      toast(`💕 Come back in ${minsLeft} min for more self-love!`);
      return;
    }
    const newCount = current.count + 1;
    const newState = { windowStart: current.windowStart, count: newCount };
    setTapState(newState);
    localStorage.setItem('bloom-love-taps', JSON.stringify(newState));
    // Floating heart
    const container = document.getElementById('avatar-hearts');
    if (container) {
      const heart = document.createElement('div');
      heart.textContent = ['💕','❤️','💚','🌿','✨'][Math.floor(Math.random()*5)];
      const rect = container.getBoundingClientRect();
      const x = e ? (e.clientX - rect.left - 10) : 55;
      const y = e ? (e.clientY - rect.top - 10) : 55;
      heart.style.cssText = `position:absolute;left:${x}px;top:${y}px;font-size:22px;pointer-events:none;animation:heartFloat 1.2s ease-out forwards;z-index:10;`;
      container.appendChild(heart);
      setTimeout(()=>heart.remove(), 1200);
    }
    if (newCount === 10) {
      const nh = Math.min(100, health + 1);
      setStats({ health: nh });
      if (userId) { try { await supabase.from('user_stats').update({ health: nh }).eq('user_id', userId); } catch {} }
      toast('💕 10 taps of self-love · +1 health!');
    }
  }

  // Coins for reaching a goal (and other small celebrations)
  async function rewardCoins(n){
    const nc=(useStore.getState().coins||0)+n;
    setStats({coins:nc});
    if(userId){ try{ await supabase.from('user_stats').update({coins:nc}).eq('user_id',userId); }catch{} }
  }

  // ── Buy or activate a scenery ──
  async function buyScene(scene) {
    const alreadyOwned = ownedScenes.includes(scene.key) || scene.cost === 0;
    if (!alreadyOwned) {
      if (coins < scene.cost) { toast('🪙 Not enough coins!'); return; }
      const nc = coins - scene.cost;
      await supabase.from('user_stats').update({ coins: nc }).eq('user_id', userId);
      setStats({ coins: nc });
      const updated = [...ownedScenes, scene.key];
      setOwnedScenes(updated);
      localStorage.setItem('bloom-owned-scenes', JSON.stringify(updated));
      toast(`🎨 ${scene.name} unlocked!`);
    }
    setAvatarScene(scene.key);
    if (userId) { try { await supabase.from('users').update({ avatar_scene: scene.key }).eq('id', userId); } catch {} }
  }

  async function load() {
    try {
      const {data:u} = await supabase.from('users').select('*').eq('id',userId).single();
      if(u){
        let sd = u.program_start_date;
        if(!sd){ sd=new Date().toISOString(); await supabase.from('users').update({program_start_date:sd}).eq('id',userId); }
        const w=getCurrentWeek(sd), d=getDayOfWeek(sd);
        const inSustainMode = u.sustain_mode !== undefined ? (u.sustain_mode || false) : false;
        setSustainMode(inSustainMode);
        // Load saved scene
        if (u.avatar_scene) setAvatarScene(u.avatar_scene);
        if(w > 4 && !inSustainMode){
          try {
            await supabase.from('users').update({sustain_mode:true}).eq('id',userId);
            setSustainMode(true);
            setSustainUnlockOpen(true);
          } catch(e) {
            console.warn('sustain_mode column not found - run add_sustain_mode.sql migration');
          }
        }
        // One-time intro for the Habit > Goal > Task system — shows once per
        // account, ever. Falls back to always-show if the column isn't run
        // yet (same defensive pattern as sustain_mode above), so it degrades
        // safely rather than crashing if the migration hasn't landed.
        if(!u.seen_habit_intro){
          setHabitIntroOpen(true);
        }
        const displayWeek = inSustainMode ? 4 : Math.min(w, 4);
        setWeek(displayWeek);
        setDay(d);
        // (The old Week 1–4 reflection pop-up is retired: the weekly
        //  reflection and seasonal check-ins replace it.)
        const src = u.archetype_key||archetypeKey||u.chronotype||'steadybuilder';
        let planHabits = getHabitsForUser(src, displayWeek);
        // New quiz: fit the program to their time, focus pillars and (with consent) barriers
        if(u.quiz_habit_count){
          const pa = await getPlanAnswers(userId);
          planHabits = fitHabits(planHabits, { habitCount:u.quiz_habit_count, focus:u.focus_pillars||[], barriers: pa?.consent ? (pa.barriers||[]) : [] });
        }
        setHabits(planHabits);
        setResultLabel(memberResultLabel(u));
        setQuizStyle(u.quiz_style||null);
        if((u.current_week||1)!==displayWeek && !inSustainMode) await supabase.from('users').update({current_week:displayWeek}).eq('id',userId);
      }
      const {data:st}=await supabase.from('user_stats').select('*').eq('user_id',userId).single();
      if(st) setStats({health:st.health,coins:st.coins,greenEnergy:st.green_energy,level:st.level});
      const { decayed, newHealth } = applyDailyDecay();
      if(decayed){
        await supabase.from('user_stats').update({ health: newHealth }).eq('user_id', userId);
      }
      const today=new Date().toISOString().split('T')[0];
      const {data:c}=await supabase.from('habit_completions').select('habit_key').eq('user_id',userId).eq('date',today);
      if(c) c.forEach(x=>{ if(!done.includes(x.habit_key)) toggleH(x.habit_key); });

      // ── Load today's sleep entry ──────────────────────────
      try {
        const today = new Date().toISOString().split('T')[0];
        const { data: sleepRows } = await supabase
          .from('sleep_logs')
          .select('*')
          .eq('user_id', userId)
          .gte('logged_at', today)
          .order('logged_at', { ascending: false })
          .limit(1);
        if (sleepRows?.[0]) setTodaySleep(sleepRows[0]);

        // Load this week's sleep entries for the card sparkline
        const ws = getWeekStartStr();
        const { data: weekSleep } = await supabase
          .from('sleep_logs')
          .select('bedtime, wake_time, quality_score, logged_at')
          .eq('user_id', userId)
          .gte('logged_at', ws)
          .order('logged_at', { ascending: true });
        if (weekSleep) setWeekSleepEntries(weekSleep);
      } catch {}

      // ── Reflection trigger ─────────────────────────────────
      checkReflectionDue();

      // ── Pillars from other devices: merge Supabase history into this one,
      // then (once per device) upload anything that only lived here.
      try {
        const remoteToday = await pullPillarHistory(userId);
        if (remoteToday) {
          setManualStats(prev => {
            const merged = { ...prev };
            ['water','mindfulness','movement','sleep','connection'].forEach(k=>{ if(remoteToday[k]!=null) merged[k]=Math.max(Number(prev[k]||0), Number(remoteToday[k])); });
            try { localStorage.setItem('bloom-daily-stats', JSON.stringify(merged)); } catch {}
            return merged;
          });
          setConnToday(getConnections());
        }
        backfillLocalHistory(userId);
      } catch {}

      setLoading(false);
    } catch(e){ console.error(e); setLoading(false); }
  }

  // ── Weekly reflection: open it when the chosen slot has passed and that
  // week hasn't been reflected on yet (up to 3 days late). Runs on load and
  // every time Home is shown, so a PWA left open still gets the prompt.
  // Closing without saving snoozes it until tomorrow, not forever.
  function checkReflectionDue(){
    try {
      const sched = JSON.parse(localStorage.getItem('bloom-reflection-schedule') || 'null');
      if (!sched) return;
      const lastWeek = localStorage.getItem('bloom-last-reflection-week');
      const due = reflectionDueWeek(sched.day, sched.time, lastWeek);
      if (!due) return;
      if (localStorage.getItem('bloom-reflection-snoozed') === `${due}|${localDateStr()}`) return;
      setReflWeek(due); setReflAuto(true); setReflScheduleSetup(false); setWeeklyReflOpen(true);
    } catch {}
  }

  function openReflection(){
    let sched = null;
    try { sched = JSON.parse(localStorage.getItem('bloom-reflection-schedule') || 'null'); } catch {}
    const lastWeek = (()=>{ try { return localStorage.getItem('bloom-last-reflection-week'); } catch { return null; } })();
    setReflWeek(reflectionWeekForManualOpen(sched, lastWeek));
    setReflAuto(false);
    setReflScheduleSetup(!sched); // first time → pick a day before the summary
    setWeeklyReflOpen(true);
  }

  function recordRoutineCompletion(key) {
    const today = new Date().toISOString().split('T')[0];
    const logKey = `${key}_${today}`;
    const current = routineLog[logKey] || 0;
    const updated = { ...routineLog, [logKey]: current + 1 };
    setRoutineLog(updated);
    localStorage.setItem('bloom-routine-log', JSON.stringify(updated));
  }

  function setRoutineFreq(key, freq) {
    const updated = { ...routineFreqs, [key]: freq };
    setRoutineFreqs(updated);
    localStorage.setItem('bloom-routine-freqs', JSON.stringify(updated));
  }

  function getTodayRoutineCount(key) {
    const today = new Date().toISOString().split('T')[0];
    return routineLog[`${key}_${today}`] || 0;
  }

  function getRoutineFreq(key) { return routineFreqs[key] || 1; }

  async function loadDayStats(dateStr) {
    setSelectedDay(dateStr);
    setDayStatsLoading(true);
    setDayStats(null);
    try {
      if (userId) {
        const { data: completions } = await supabase
          .from('habit_completions').select('habit_key').eq('user_id', userId).eq('date', dateStr);
        const keys = completions?.map(c => c.habit_key) || [];
        const completed = allHabits.filter(h => keys.includes(h.key));
        const totalCoins = completed.reduce((a, h) => a + h.coins, 0);
        const totalGE = completed.reduce((a, h) => a + h.ge, 0);
        const routineDone = Object.entries(routineLog)
          .filter(([k]) => k.endsWith(`_${dateStr}`))
          .map(([k, v]) => ({ key: k.replace(`_${dateStr}`, ''), count: v }));
        setDayStats({ date: dateStr, completed, totalCoins, totalGE, routineDone });
      } else {
        const today = new Date().toISOString().split('T')[0];
        if (dateStr === today) {
          const completed = allHabits.filter(h => done.includes(h.key));
          setDayStats({ date: dateStr, completed, totalCoins: completed.reduce((a,h)=>a+h.coins,0), totalGE: completed.reduce((a,h)=>a+h.ge,0), routineDone: [] });
        } else {
          setDayStats({ date: dateStr, completed: [], totalCoins: 0, totalGE: 0, routineDone: [] });
        }
      }
    } catch(e) { console.error(e); }
    setDayStatsLoading(false);
  }

  async function loadInv(){
    const {data}=await supabase.from('user_inventory').select('*').eq('user_id',userId);
    if(data) setInventory(data);
  }

  async function loadStreaks(){
    if(!userId) return;
    const {data}=await supabase.from('habit_streaks').select('*').eq('user_id',userId);
    if(data){
      const map={};
      data.forEach(s=>{ map[s.habit_key]=s; });
      setStreaks(map);
    }
  }

  async function loadWeeklyData(){
    if(!userId) return;
    const dates = [];
    for(let i=6; i>=0; i--){
      const d = new Date();
      d.setDate(d.getDate() - i);
      dates.push(d.toISOString().split('T')[0]);
    }
    const {data} = await supabase.from('habit_completions')
      .select('date, habit_key')
      .eq('user_id', userId)
      .in('date', dates);
    if(data){
      const map = {};
      data.forEach(c => {
        if(!map[c.date]) map[c.date] = [];
        map[c.date].push(c.habit_key);
      });
      setWeeklyData(map);
    }
  }

  async function loadBadHabitsFromDb(){
    if(!userId) return;
    try {
      const {data} = await supabase.from('bad_habits').select('*').eq('user_id', userId);
      if(data && data.length > 0){
        const { badHabits: existing } = useStore.getState();
        data.forEach(row => {
          const bh = { key:row.key, name:row.name, emoji:row.emoji, type:row.type, unit:row.unit, threshold:row.threshold, healthPenalty:row.health_penalty };
          if(!existing.some(h => h.key === row.key)) useStore.getState().addBadHabit(bh);
        });
      }
    } catch(e){ console.error('loadBadHabitsFromDb', e); }
  }

  // ── Home: "Build Toward" — suggested habits, leading with the destination,
  // not the weekly mechanics. Adopting one creates the underlying Goal with
  // a sensible starting frequency already set — no form, one tap.
  async function loadSuggestedHabits(){
    if(!userId) return;
    try{
      const existingGoals = await getGoals(userId);
      const existingNames = new Set(existingGoals.map(g=>g.name.toLowerCase()));
      const src = archetypeKey || 'default';
      const pool = SUGGESTED_HABITS_TO_BUILD[src] || SUGGESTED_HABITS_TO_BUILD.default;
      setSuggestedHabits(pool.filter(sg=>!existingNames.has(sg.name.toLowerCase())));
    } catch(e){ console.error('loadSuggestedHabits', e); }
  }

  async function adoptSuggestedHabit(sg){
    const goal = await createGoal(userId, { name: sg.name, emoji: sg.emoji, category: sg.category, weekly_target: sg.weekly_target, is_custom: false });
    if(goal){
      setSuggestedHabits(prev=>prev.filter(h=>h.name!==sg.name));
      toast(`🎯 Building toward: ${sg.name}`);
      setTab('goals');
    }
  }

  // ── Demoted habits: any habit with no recent streak gets a goal-styled
  // prompt instead of a checkbox — never silently guessing a frequency for
  // them. Loaded once alongside everything else on userId.
  // Settings → Start fresh. Clears the plan; never touches logs or history.
  async function doFreshStart({ habits: resetHabits, habitMode, goals: resetGoals, quitting }){
    try{
      if(resetHabits){
        setRemovedHabits([]);
        try{ localStorage.removeItem('bloom-removed-habits'); }catch{}
        useStore.setState({ customHabits: [], energyModeSetupDone: false, habitsByMode: { low: [], normal: [], high: [] } });
        if(habitMode==='blank'){
          try{ localStorage.setItem('bloom-blank-slate','1'); }catch{}
          setBlankSlate(true);
        } else {
          try{ localStorage.removeItem('bloom-blank-slate'); }catch{}
          setBlankSlate(false);
          if(userId){
            const now=new Date().toISOString();
            await supabase.from('users').update({ program_start_date: now, current_week: 1 }).eq('id',userId);
            try{ await supabase.from('users').update({ sustain_mode: false }).eq('id',userId); }catch{}
          }
        }
      }
      if(resetGoals && userId){
        await supabase.from('goals').update({ status: 'archived' }).eq('user_id',userId).eq('status','active');
      }
      if(quitting){
        useStore.setState({ badHabits: [], badHabitLogsToday: {} });
        if(userId){ try{ await supabase.from('bad_habits').delete().eq('user_id',userId); }catch{} }
        try{ localStorage.removeItem('bloom-bad-habit-goals'); }catch{}
      }
      setFreshOpen(false);
      toast('🌱 Fresh start — your history is safe');
      await load();
      try{ await loadLinkedGoals(); }catch{}
      setTab('dashboard');
    }catch(e){
      console.error('fresh start', e);
      toast('Something went wrong — nothing in your history was touched');
    }
  }

  async function loadLinkedGoals(){
    if(!userId) return;
    try{
      const allGoals = await getGoals(userId);
      const byKey = {};
      allGoals.forEach(g => { if(g.linked_habit_key) byKey[g.linked_habit_key] = g; });
      setLinkedGoalsByHabitKey(byKey);

      const weekStart = getWeekStart();
      const counts = {};
      for(const g of Object.values(byKey)){
        if(g.state === 'goal') counts[g.id] = await getGoalWeekCount(g.id, weekStart);
      }
      setLinkedGoalWeekCounts(counts);
    } catch(e){ console.error('loadLinkedGoals', e); }
  }

  // A habit reads as "stale" — needs a goal prompt instead of a checkbox —
  // when it has no recent completion. Recency, not just streak value, since
  // an old frozen streak number can otherwise lie about something abandoned.
  function isHabitStale(habitKey){
    const s = streaks[habitKey];
    // New habit with zero history — show normal checkbox, not a "slipped" prompt.
    // Only show the frequency picker if the user has previously done this habit
    // (longest_streak > 0) but hasn't touched it recently.
    if(!s || !s.longest_streak) return false;
    if(!s.current_streak) return true;
    const today = new Date().toISOString().split('T')[0];
    const yesterday = new Date(Date.now()-86400000).toISOString().split('T')[0];
    return s.last_completed !== today && s.last_completed !== yesterday;
  }

  async function setHabitGoalFrequency(h, weeklyTarget){
    const goal = await createGoal(userId, {
      name: h.name, emoji: h.emoji, category: h.category,
      weekly_target: weeklyTarget, is_custom: false, linked_habit_key: h.key,
    });
    if(goal){
      setLinkedGoalsByHabitKey(prev=>({...prev,[h.key]:goal}));
      setLinkedGoalWeekCounts(prev=>({...prev,[goal.id]:0}));
      const isFirstTime = !streaks[h.key]?.longest_streak;
      toast(`🎯 ${isFirstTime ? `Goal set` : `Building back up`} — ${h.name} ${weeklyTarget}x/week`);
    }
  }

  async function logLinkedGoalProgress(goal, isBacklog = false){
    const today = new Date().toISOString().split('T')[0];
    // Second tap on the same day: it used to log again AND pay coins + health
    // again. Now it asks, and an extra same-day log only counts toward the
    // weekly target (some goals, like 3 plant-based meals a week, can happen
    // twice in a day).
    const alreadyToday = !isBacklog && goalsLoggedToday.has(goal.id);
    if(alreadyToday){
      if(typeof window !== 'undefined' && !window.confirm(`${goal.name} is already logged today. Log another one?`)) return;
      const ok2 = await logGoalInstance(goal.id, userId);
      if(ok2){ setLinkedGoalWeekCounts(prev=>({...prev,[goal.id]:(prev[goal.id]||0)+1})); toast(`✓ Extra ${goal.name} logged · counts toward this week`); }
      return;
    }
    const ok = await logGoalInstance(goal.id, userId);
    if(ok){
      setLinkedGoalWeekCounts(prev=>({...prev,[goal.id]:(prev[goal.id]||0)+1}));
      // Award coins + health unless this is a backlogged entry
      if(!isBacklog){
        // Find the habit to get its coin/GE value
        const linkedHabit = allHabits.find(h => h.key === goal.linked_habit_key);
        const coinReward = linkedHabit ? linkedHabit.coins : 10;
        const geReward   = linkedHabit ? (linkedHabit.ge || 0) : 0;
        const nc = coins + coinReward;
        const ng = ge + geReward;
        const habitCap = corePillarsCap(manualStats);
        const nh = Math.min(habitCap, health + 3);
        if(userId) await supabase.from('user_stats').update({coins:nc,green_energy:ng,health:nh}).eq('user_id',userId);
        setStats({coins:nc,greenEnergy:ng,health:nh});
        // Also insert a habit_completion so it shows in the planner
        if(userId && goal.linked_habit_key){
          await supabase.from('habit_completions')
            .upsert({user_id:userId,habit_key:goal.linked_habit_key,date:today},{onConflict:'user_id,habit_key,date'});
          loadWeeklyData();
        }
        setGoalsLoggedToday(prev=>{
          const next = new Set(prev);
          next.add(goal.id);
          try {
            const raw = JSON.parse(localStorage.getItem('bloom-goals-today') || '{}');
            raw[today] = [...next];
            localStorage.setItem('bloom-goals-today', JSON.stringify({[today]: raw[today]}));
          } catch {}
          return next;
        });
        toast(`✓ ${goal.name} logged · +${coinReward} 🪙${geReward>0?` +${geReward} ⚡`:''}`);
      } else {
        // Backlog: also insert habit_completion for past date but NO coins
        if(userId && goal.linked_habit_key && goal._backlogDate){
          await supabase.from('habit_completions')
            .upsert({user_id:userId,habit_key:goal.linked_habit_key,date:goal._backlogDate},{onConflict:'user_id,habit_key,date'});
        }
        toast(`✓ ${goal.name} logged (no coins for backlogged entries)`);
      }
    }
  }

  async function updateStreak(habitKey, completing){
    if(!userId) return;
    const today=new Date().toISOString().split('T')[0];
    const yesterday=new Date(Date.now()-86400000).toISOString().split('T')[0];
    const existing=streaks[habitKey];
    if(completing){
      let newStreak=1;
      let longest=existing?.longest_streak||0;
      if(existing?.last_completed===yesterday){ newStreak=(existing.current_streak||0)+1; }
      else if(existing?.last_completed===today){ return; }
      longest=Math.max(longest, newStreak);
      await supabase.from('habit_streaks').upsert(
        { user_id:userId, habit_key:habitKey, current_streak:newStreak, longest_streak:longest, last_completed:today },
        { onConflict:'user_id,habit_key' }
      );
      setStreaks(prev=>({...prev,[habitKey]:{...prev[habitKey],current_streak:newStreak,longest_streak:longest,last_completed:today}}));
      if(newStreak===7)  toast(`🔥 7-day streak on ${habitKey.replace(/_/g,' ')}! Keep going!`);
      if(newStreak===14) toast(`⚡ 14-day streak! You're on fire!`);
      if(newStreak===21) toast(`🌟 21 days — this is now a habit!`);
      if(newStreak===30) toast(`🏆 30-day streak! Incredible!`);
    } else {
      if(existing?.last_completed===today){
        const newStreak=Math.max(0,(existing.current_streak||1)-1);
        await supabase.from('habit_streaks').upsert(
          { user_id:userId, habit_key:habitKey, current_streak:newStreak, longest_streak:existing.longest_streak||0, last_completed:newStreak>0?yesterday:null },
          { onConflict:'user_id,habit_key' }
        );
        setStreaks(prev=>({...prev,[habitKey]:{...prev[habitKey],current_streak:newStreak}}));
      }
    }
  }

  // "3x 5-min …" steps: each tap logs one; the real log happens on the last
  const [, setRepTick] = useState(0);
  const repeatOf = (id, name, isDone) => { const n = repeatCount(name); return { n, done: isDone ? n : getRepeatDone(id) }; };
  function withRepeat(id, name, isDone, action){
    const n = repeatCount(name);
    if(n>1 && !isDone){
      const c = getRepeatDone(id)+1;
      if(c<n){ setRepeatDone(id, c); setRepTick(x=>x+1); toast(`✓ ${c} of ${n} · ${name}`); return; }
      setRepeatDone(id, 0);
    }
    action();
  }
  const tapHabit = (h) => withRepeat(`habit:${h.key}`, h.name, done.includes(h.key), ()=>toggleHabit(h));

  async function toggleHabit(h){
    const isD=done.includes(h.key);
    toggleH(h.key);
    const today=new Date().toISOString().split('T')[0];
    if(!isD){
      if(userId) await supabase.from('habit_completions').insert({user_id:userId,habit_key:h.key,date:today});
      const nc=coins+h.coins,ng=ge+h.ge;
      const habitCap=corePillarsCap(manualStats);
      const nh=Math.min(habitCap,health+3);
      if(userId) await supabase.from('user_stats').update({coins:nc,green_energy:ng,health:nh}).eq('user_id',userId);
      setStats({coins:nc,greenEnergy:ng,health:nh});
      await updateStreak(h.key, true);
      loadWeeklyData();
      toast(`✅ +${h.coins} 🪙${h.ge>0?` +${h.ge} ⚡`:''}`);
    } else {
      if(userId) await supabase.from('habit_completions').delete().eq('user_id',userId).eq('habit_key',h.key).eq('date',today);
      const nc=Math.max(0,coins-h.coins),ng=Math.max(0,ge-h.ge),nh=Math.max(0,health-2);
      if(userId) await supabase.from('user_stats').update({coins:nc,green_energy:ng,health:nh}).eq('user_id',userId);
      setStats({coins:nc,greenEnergy:ng,health:nh});
      await updateStreak(h.key, false);
      loadWeeklyData();
      toast('↩️ Habit unmarked');
    }
  }

  async function buyItem(item){
    const isGE=item.ge>0;
    if(isGE&&ge<item.ge){toast('⚡ Not enough GE!');return;}
    if(!isGE&&coins<item.cost){toast('🪙 Not enough coins!');return;}
    if(inventory.some(i=>i.item_key===item.key)){toast('Already owned!');return;}
    if(isGE){const ng=ge-item.ge;await supabase.from('user_stats').update({green_energy:ng}).eq('user_id',userId);setStats({greenEnergy:ng});}
    else{const nc=coins-item.cost;await supabase.from('user_stats').update({coins:nc}).eq('user_id',userId);setStats({coins:nc});}
    await supabase.from('user_inventory').insert({user_id:userId,item_key:item.key,item_name:item.name});
    loadInv(); toast(`🛍 ${item.name} added!`);
  }

  async function equipItem(item){
    await supabase.from('user_inventory').update({equipped:false}).eq('user_id',userId);
    await supabase.from('user_inventory').update({equipped:true}).eq('user_id',userId).eq('item_key',item.item_key);
    loadInv(); toast(`✨ ${item.item_name} equipped!`);
  }

  // Green Energy is PLEDGED to a cause, not donated: no money moves yet.
  // Once the donation pool starts, WELL donates a share of revenue each
  // month, split between causes by the cohort's pledges (see the spec).
  async function donateGE(cause,amt){
    if(ge<amt){toast('⚡ Not enough GE!');return;}
    const ng=ge-amt;
    await supabase.from('user_stats').update({green_energy:ng}).eq('user_id',userId);
    await supabase.from('green_donations').insert({user_id:userId,organization:cause,amount_ge:amt});
    await supabase.from('community_posts').insert({user_id:userId,user_name:name,user_avatar_emoji:avEmoji,post_type:'donation',content:`Pledged ${amt} GE to ${cause} 🌍`});
    setStats({greenEnergy:ng}); toast(`🌍 ${amt} GE pledged to ${cause}`); setDonateOpen(false);
    loadPlanetStats();
  }

  const [planetStats, setPlanetStats] = useState(null); // { mine, cohortMonth, byCause }
  async function loadPlanetStats(){
    try{
      const monthStart = new Date(); monthStart.setDate(1);
      const ms = monthStart.toISOString().split('T')[0];
      const {data:mine} = await supabase.from('green_donations').select('amount_ge').eq('user_id',userId);
      const mineTotal=(mine||[]).reduce((a,r)=>a+Number(r.amount_ge||0),0);
      // Group totals as sums only (members can't read each other's pledges)
      const {data:t,error}=await supabase.rpc('planet_totals',{ p_since: ms });
      if(!error && t){
        setPlanetStats({ mine:mineTotal, cohortMonth:Number(t.total||0), byCause:t.by_cause||{} });
      } else {
        const {data:month}=await supabase.from('green_donations').select('organization,amount_ge,created_at').gte('created_at', ms);
        const byCause = {};
        (month||[]).forEach(r=>{ byCause[r.organization]=(byCause[r.organization]||0)+Number(r.amount_ge||0); });
        setPlanetStats({ mine:mineTotal, cohortMonth:(month||[]).reduce((a,r)=>a+Number(r.amount_ge||0),0), byCause });
      }
    }catch{ setPlanetStats({mine:0,cohortMonth:0,byCause:{}}); }
  }
  useEffect(()=>{ if(userId && tab==='planet') loadPlanetStats(); },[tab, userId]);

  async function openBacklog(dateStr){
    setBacklogDate(dateStr);
    setBacklogOpen(true);
    setBacklogLoading(true);
    setBacklogBadLogs({});
    try {
      if(userId){
        const [{data:hc},{data:bhl}] = await Promise.all([
          supabase.from('habit_completions').select('habit_key').eq('user_id',userId).eq('date',dateStr),
          supabase.from('bad_habit_logs').select('*').eq('user_id',userId).eq('date',dateStr),
        ]);
        setBacklogCompletions(hc?.map(c=>c.habit_key) || []);
        const badMap = {};
        (bhl||[]).forEach(r=>{ badMap[r.bad_habit_key]={did_it:r.did_it,amount:r.amount,failed:r.failed}; });
        setBacklogBadLogs(badMap);
      } else {
        const today = new Date().toISOString().split('T')[0];
        setBacklogCompletions(dateStr===today ? [...done] : []);
      }
    } catch(e){ console.error(e); setBacklogCompletions([]); }
    setBacklogLoading(false);
  }

  async function toggleBacklogBadHabit(h, val, dateStr){
    // Always no health penalty for backlogged bad habit entries
    const entry = backlogBadLogs[h.key];
    let newLog;
    if(h.type === 'binary'){
      const didIt = val; // true = did it, false = didn't
      newLog = { did_it: didIt, amount: null, failed: didIt };
    } else {
      const num = Number(val);
      newLog = { did_it: null, amount: num, failed: num > (h.threshold ?? 0) };
    }
    // If clicking same binary value again, remove the log
    if(h.type === 'binary' && entry?.did_it === val){
      setBacklogBadLogs(prev=>{ const n={...prev}; delete n[h.key]; return n; });
      if(userId) await supabase.from('bad_habit_logs').delete().eq('user_id',userId).eq('bad_habit_key',h.key).eq('date',dateStr);
      toast(`↩️ ${h.name} removed from ${dateStr}`);
      return;
    }
    setBacklogBadLogs(prev=>({...prev,[h.key]:newLog}));
    if(userId){
      await supabase.from('bad_habit_logs').upsert(
        {user_id:userId,bad_habit_key:h.key,date:dateStr,did_it:newLog.did_it,amount:newLog.amount,failed:newLog.failed},
        {onConflict:'user_id,bad_habit_key,date'}
      );
    }
    toast(`📅 ${h.name} logged for ${dateStr} (no health penalty for backlog)`);
  }

  async function toggleBacklogHabit(h, dateStr){
    const isD = backlogCompletions.includes(h.key);
    const isToday = dateStr === new Date().toISOString().split('T')[0];
    if(!isD){
      if(userId) await supabase.from('habit_completions').upsert({user_id:userId,habit_key:h.key,date:dateStr},{onConflict:'user_id,habit_key,date'});
      setBacklogCompletions(prev=>[...prev,h.key]);
      if(isToday){
        // Today's entry: award full coins + health
        const nc=coins+h.coins, ng=ge+h.ge;
        const habitCap=corePillarsCap(manualStats);
        const nh=Math.min(habitCap,health+3);
        if(userId) await supabase.from('user_stats').update({coins:nc,green_energy:ng,health:nh}).eq('user_id',userId);
        setStats({coins:nc,greenEnergy:ng,health:nh});
        await updateStreak(h.key, true);
        toast(`✅ +${h.coins} 🪙${h.ge>0?` +${h.ge} ⚡`:''}`);
      } else {
        // Backlog: no coins
        toast(`📅 ${h.name} added to ${dateStr} (no coins for backlogged entries)`);
      }
      loadWeeklyData();
    } else {
      if(userId) await supabase.from('habit_completions').delete().eq('user_id',userId).eq('habit_key',h.key).eq('date',dateStr);
      setBacklogCompletions(prev=>prev.filter(k=>k!==h.key));
      if(isToday){
        const nc=Math.max(0,coins-h.coins),ng=Math.max(0,ge-h.ge),nh=Math.max(0,health-2);
        if(userId) await supabase.from('user_stats').update({coins:nc,green_energy:ng,health:nh}).eq('user_id',userId);
        setStats({coins:nc,greenEnergy:ng,health:nh});
        await updateStreak(h.key, false);
        toast('↩️ Habit unmarked');
      } else {
        toast(`📅 ${h.name} removed from ${dateStr}`);
      }
      loadWeeklyData();
    }
  }

  async function submitRefl(){
    const prev=week-1;
    await supabase.from('weekly_reflections').insert({user_id:userId,week_number:prev,what_worked:refl.worked,what_was_challenging:refl.challenging,energy_level:refl.energy});
    await supabase.from('users').update({current_week:week}).eq('id',userId);
    await supabase.from('community_posts').insert({user_id:userId,user_name:name,user_avatar_emoji:avEmoji,post_type:'week_complete',content:`Completed Week ${prev} of my wellness journey! 🌱`});
    setReflOpen(false); toast(`✨ Week ${prev} complete!`); load();
  }

  // Quick Start → the Routines tab opens this routine with the timer already running
  function startRoutine(key){
    setAutoRoutine({ key, t: Date.now() });
    setTab('routines');
  }

  function toggleTimer(){
    if(rRunning){ clearInterval(rTimer.current); setRRunning(false); }
    else {
      setRRunning(true);
      rTimer.current=setInterval(()=>{
        setRSecs(prev=>{
          if(prev<=1){
            clearInterval(rTimer.current); setRRunning(false);
            setRStep(s=>{
              const r=ROUTINES[routine];
              if(!r) return s;
              if(s+1<r.steps.length){
                setTimeout(()=>setRSecs(r.steps[s+1].duration*60),50);
                toast(`✅ Next: ${r.steps[s+1].name}`);
                return s+1;
              } else {
                toast('🎉 Routine complete! +20 🪙');
                recordRoutineCompletion(routine);
                const nc=coins+20;
                supabase.from('user_stats').update({coins:nc}).eq('user_id',userId);
                setStats({coins:nc}); setRoutine(null); return s;
              }
            });
            return 0;
          }
          return prev-1;
        });
      },1000);
    }
  }

  function skipStep(){
    clearInterval(rTimer.current); setRRunning(false);
    const r=ROUTINES[routine]; if(!r) return;
    if(rStep+1<r.steps.length){ const n=rStep+1; setRStep(n); setRSecs(r.steps[n].duration*60); }
    else setRoutine(null);
  }

  if(loading) return(
    <div style={{minHeight:'100vh',display:'flex',alignItems:'center',justifyContent:'center',background:'#f7f3ed'}}>
      <div style={{textAlign:'center'}}><div style={{fontSize:48,marginBottom:16}}>🌱</div><p style={{fontSize:14,color:'#888'}}>Loading...</p></div>
    </div>
  );

  const NotifButton = () => {
    const [notifState, setNotifState] = useState(() => {
      if (typeof window !== 'undefined' && Notification?.permission === 'granted') return 'granted';
      if (typeof window !== 'undefined' && Notification?.permission === 'denied') return 'denied';
      return 'idle';
    });
    async function handleEnable() {
      setNotifState('loading');
      const timeout = setTimeout(() => setNotifState('idle'), 8000);
      try {
        const permission = await Notification.requestPermission();
        clearTimeout(timeout);
        if (permission === 'granted') {
          setNotifState('granted');
          toast('🔔 Notifications enabled!');
          if (window.OneSignalDeferred) {
            window.OneSignalDeferred.push(async function(OneSignal) {
              try {
                await OneSignal.Notifications.requestPermission();
                const id = OneSignal.User.PushSubscription.id;
                if (id && userId) await supabase.from('users').update({ onesignal_id: id }).eq('id', userId);
              } catch(e) { console.error('OneSignal secondary error:', e); }
            });
          }
        } else { setNotifState('denied'); }
      } catch(e) { clearTimeout(timeout); console.error(e); setNotifState('denied'); }
    }
    const states = {
      idle:    { label: '🔔 Enable notifications', bg: '#1a2e1a', color: 'white', clickable: true },
      loading: { label: '⏳ Waiting for permission...', bg: '#3a5a3a', color: 'white', clickable: false },
      granted: { label: '✅ Notifications enabled', bg: '#8aad8a', color: 'white', clickable: false },
      denied:  { label: '❌ Blocked — enable in browser settings', bg: '#e07070', color: 'white', clickable: false },
    };
    const s = states[notifState];
    return (
      <div style={{ marginBottom: 16 }}>
        <button onClick={s.clickable ? handleEnable : undefined}
          style={{ width:'100%', padding:'13px 20px', background:s.bg, color:s.color, border:'none', borderRadius:12, fontSize:13, fontWeight:600, cursor:s.clickable?'pointer':'default', fontFamily:'DM Sans, sans-serif', transition:'all 0.3s', textAlign:'center' }}>
          {s.label}
        </button>
        {notifState === 'granted' && <p style={{ fontSize:11, color:'#5a7a5a', marginTop:6, textAlign:'center' }}>You&apos;ll receive habit reminders and community updates 🌱</p>}
        {notifState === 'denied' && <p style={{ fontSize:11, color:'#888', marginTop:6, textAlign:'center' }}>iPhone: Settings → Safari → scroll to your site → Notifications → Allow</p>}
      </div>
    );
  };

  const DashboardPostCard=()=>{
    const [text, setText] = useState('');
    const [posting, setPosting] = useState(false);
    async function submit() {
      if (!text.trim() || !userId) return;
      setPosting(true);
      const { data, error } = await supabase.from('community_posts').insert({ user_id:userId, user_name:name||'J Bea', user_avatar_emoji:avEmoji||'🌿', content:text.trim(), post_type:'check_in', parent_id:null }).select().single();
      if (data && !error) { setText(''); toast('✅ Posted to community!'); }
      setPosting(false);
    }
    return (
      <div style={{background:'white',border:'1.5px solid #e8e4de',borderRadius:20,padding:20}}>
        <div style={{fontSize:10,fontWeight:600,textTransform:'uppercase',letterSpacing:'1.2px',color:'#888',marginBottom:14}}>Post to Community</div>
        <div style={{display:'flex',gap:10,alignItems:'flex-start'}}>
          <AvatarCircle size={34} ring="#8aad8a" emoji={avEmoji||'🌿'} url={buildAvatarUrl({ name, avatarSkin, avatarHair, avatarHairColor, avatarEyes, avatarBg, avatarAccessory, health, isRestDayToday })}/>
          <div style={{flex:1}}>
            <textarea value={text} onChange={e=>setText(e.target.value)} placeholder="Share a tip, recipe, science insight, or encouragement..." rows={2}
              style={{width:'100%',padding:'10px 13px',border:'1.5px solid #e8e4de',borderRadius:12,fontSize:13,fontFamily:'DM Sans,sans-serif',outline:'none',color:'#2a2a2a',background:'#f7f3ed',resize:'vertical',transition:'border-color 0.2s',lineHeight:1.5}}
              onFocus={e=>e.target.style.borderColor='#8aad8a'} onBlur={e=>e.target.style.borderColor='#e8e4de'}/>
            <div style={{display:'flex',justifyContent:'flex-end',marginTop:8}}>
              <button onClick={submit} disabled={posting||!text.trim()}
                style={{padding:'8px 18px',background:text.trim()?'#8aad8a':'#e8e4de',color:text.trim()?'white':'#aaa',border:'none',borderRadius:10,fontSize:13,fontWeight:600,cursor:text.trim()?'pointer':'not-allowed',fontFamily:'DM Sans,sans-serif',transition:'all 0.2s'}}>
                {posting?'Posting...':'Post →'}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  };

  const AvatarCard=()=>{
    const THREE_HOURS = 3*60*60*1000;
    const now = Date.now();
    const windowExpired = (now - tapState.windowStart) >= THREE_HOURS;
    const activeTaps = windowExpired ? 0 : tapState.count;
    const tapsFull = activeTaps >= 10;

    const baseEyes = (avatarEyes==='glasses'||avatarEyes==='sunglasses') ? avatarEyes : 'open';
    const { mouth:moodMouth, eyes:moodEyes, label:moodLabel } = getMoodExpression(health, baseEyes, { isRestDay: isRestDayToday });

    const p = new URLSearchParams();
    p.set('seed', name||'wellness');
    p.set('skinColor', avatarSkin);
    p.set('hair', avatarHair);
    p.set('hairColor', avatarHairColor);
    p.set('eyes', moodEyes);
    p.set('mouth', moodMouth);
    p.set('backgroundColor', avatarBg);
    p.set('body', avatarAccessory||'rounded');
    p.set('facialHairProbability','0');
    const dicebearUrl = `https://api.dicebear.com/9.x/personas/svg?${p.toString()}`;

    const currentScene = SCENES.find(s=>s.key===avatarScene) || SCENES[0];

    return(
      <div style={{background:currentScene.gradient,border:'1.5px solid #b5ceb5',borderRadius:20,padding:22,textAlign:'center',transition:'background 0.6s ease'}}>
        <div style={{fontSize:10,fontWeight:600,textTransform:'uppercase',letterSpacing:'1.2px',color:'rgba(0,0,0,0.4)',marginBottom:16}}>Your Companion</div>

        {/* Tappable avatar with hearts overlay */}
        <div id="avatar-hearts" onClick={handleLoveTap}
          style={{position:'relative',width:130,height:130,margin:'0 auto 10px',cursor:tapsFull?'default':'pointer'}}>
          <div style={{width:130,height:130,borderRadius:'50%',background:'linear-gradient(135deg,#c8ddc8,#a8c4a8)',display:'flex',alignItems:'center',justifyContent:'center',border:'3px solid rgba(255,255,255,0.7)',boxShadow:'0 8px 28px rgba(90,122,90,0.18)',animation:'breathe 4s ease-in-out infinite',position:'relative',overflow:'hidden'}}>
            <object type="image/svg+xml" data={dicebearUrl} style={{width:'100%',height:'100%',objectFit:'cover',pointerEvents:'none'}}>
              <span style={{fontSize:54}}>🧑‍🌿</span>
            </object>
          </div>
          <AvatarAccessoryOverlay itemKey={equipped?.item_key||null}/>
          <div style={{position:'absolute',bottom:4,right:4,background:'#d4af6a',color:'white',fontSize:11,fontWeight:700,padding:'3px 8px',borderRadius:8,zIndex:3}}>Lv.{level}</div>
        </div>

        {/* Tap progress bar */}
        <div style={{marginBottom:10}}>
          <div style={{fontSize:11,color:tapsFull?'rgba(0,0,0,0.3)':'#c4789a',marginBottom:5,fontWeight:500}}>
            {tapsFull ? '💕 Come back later for more' : '💕 Show yourself some love'}
          </div>
          <div style={{display:'flex',gap:3,justifyContent:'center'}}>
            {Array.from({length:10},(_,i)=>(
              <div key={i} style={{width:7,height:7,borderRadius:'50%',background:i<activeTaps?'#e8a8b8':'rgba(0,0,0,0.12)',transition:'background 0.2s'}}/>
            ))}
          </div>
        </div>

        <div style={{fontFamily:'Instrument Serif,serif',fontSize:17,marginBottom:2}}>{name}</div>
        <div style={{fontSize:11,color:'rgba(0,0,0,0.35)',marginBottom:10}}>{moodLabel}</div>

        <button onClick={()=>setTab('settings')} style={{fontSize:11,color:'#5a7a5a',background:'rgba(255,255,255,0.5)',border:'1px solid #b5ceb5',borderRadius:99,padding:'4px 12px',cursor:'pointer',fontFamily:'DM Sans,sans-serif',fontWeight:600,marginBottom:12}}>
          ✏️ Customise avatar
        </button>

        {[{label:'❤️ Health',val:health,fill:health>60?'linear-gradient(90deg,#70c070,#4ea84e)':health>30?'linear-gradient(90deg,#e8b84a,#d4a030)':'linear-gradient(90deg,#e07070,#c04040)'},{label:'📋 Today',val:pct,fill:'linear-gradient(90deg,#8aad8a,#5a7a5a)'}].map(b=>(
          <div key={b.label} style={{marginBottom:8,cursor:b.label.includes('Health')?'pointer':'default'}}
            {...(b.label.includes('Health')?{role:'button',tabIndex:0,title:'See what’s helping and hurting',onClick:()=>setHealthInfoOpen(true),onKeyDown:e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();setHealthInfoOpen(true);}}}:{})}>
            <div style={{display:'flex',justifyContent:'space-between',fontSize:11,fontWeight:500,marginBottom:3}}><span>{b.label}{b.label.includes('Health')&&<span style={{marginLeft:4,fontSize:10,color:'#5a7a5a',fontWeight:600}}>details ›</span>}</span><span>{b.val}%</span></div>
            <div style={{height:6,background:'rgba(0,0,0,0.1)',borderRadius:99,overflow:'hidden'}}><div style={{height:'100%',width:`${b.val}%`,background:b.fill,borderRadius:99,transition:'width 0.8s'}}/></div>
          </div>
        ))}

        <div style={{display:'flex',gap:8,marginTop:14}}>
          {[{v:coins.toLocaleString(),l:'🪙 Coins',c:'#d4af6a'},{v:ge,l:'⚡ GE',c:'#38a855'}].map(x=>(
            <div key={x.l} style={{flex:1,background:'rgba(255,255,255,0.6)',border:'1.5px solid rgba(255,255,255,0.8)',borderRadius:10,padding:'9px 6px',textAlign:'center'}}>
              <div style={{fontSize:15,fontWeight:700,fontFamily:'Syne,sans-serif',color:x.c}}>{x.v}</div>
              <div style={{fontSize:10,color:'#888'}}>{x.l}</div>
            </div>
          ))}
        </div>

        <div style={{background:'rgba(232,217,196,0.6)',border:'1px solid rgba(196,168,130,0.5)',borderRadius:10,padding:'8px 10px',fontSize:10,color:'#7a6040',marginTop:12,textAlign:'left',lineHeight:1.5}}>
          🔬 Lally et al. (2010): habits form in 18–254 days — consistency is the key variable.
        </div>
        {isAdmin && lastDecayDate && (
          <div style={{marginTop:8,fontSize:9,color:'rgba(0,0,0,0.2)',textAlign:'center'}}>🕐 Decay last ran: {lastDecayDate}</div>
        )}
      </div>
    );
  };

  // ── Baby steps (the old habit cards) ─────────────────────────────────────
  // Program + custom habits now live as baby steps under each pillar's goals.
  // Same three states as before: normal checkbox, re-proving (weekly log),
  // and "pick a weekly target". Called as functions (see workflow note).
  const EnergyChip=()=>(
    energyModeSetupDone && energyMode && (() => {
            const cfg = {low:{e:'🌙',c:'#8a7a9e',b:'#f3f0f8'},normal:{e:'🌿',c:'#5a7a5a',b:'#f0f7f0'},high:{e:'⚡',c:'#c4880a',b:'#fdf8ed'}};
            const lbl = {low:'Low Energy',normal:'Normal',high:'High Energy'};
            const m = cfg[energyMode];
            return <button onClick={()=>setModeEditorOpen(true)} style={{display:'inline-flex',alignItems:'center',gap:4,padding:'3px 10px',background:m.b,border:`1px solid ${m.c}40`,borderRadius:99,fontSize:11,fontWeight:600,color:m.c,cursor:'pointer',fontFamily:'DM Sans,sans-serif'}}>{m.e} {lbl[energyMode]} <span style={{fontSize:9,opacity:0.6}}>✏️</span></button>;
          })()
  );
  const AddStepButton=()=>(
    <button onClick={()=>setCustomHabitOpen(true)}
      style={{display:'flex',alignItems:'center',gap:5,padding:'6px 12px',background:'#f3f8f3',border:'1.5px solid #b5ceb5',borderRadius:99,fontSize:12,fontWeight:600,color:'#5a7a5a',cursor:'pointer',fontFamily:'DM Sans,sans-serif',transition:'all 0.2s'}}>
      ＋ Add a baby step
    </button>
  );
  const HabitCard=(h)=>{
          const d=done.includes(h.key);
          const streak=streaks[h.key]?.current_streak||0;
          const longest=streaks[h.key]?.longest_streak||0;
          const linkedGoal = linkedGoalsByHabitKey[h.key];
          const isReProving = linkedGoal && linkedGoal.state === 'goal';
          // Show goal frequency picker if:
          // (a) stale — had history but gone quiet, OR
          // (b) brand new — no linked goal and no streak history yet
          const isNewHabit = !linkedGoal && !streaks[h.key]?.longest_streak;
          const needsGoalPrompt = !linkedGoal && (isHabitStale(h.key) || isNewHabit);

          // ── State 2: re-proving — goal-styled progress card, no checkbox ──
          if(isReProving){
            const count = linkedGoalWeekCounts[linkedGoal.id]||0;
            const pct = Math.min(100, Math.round((count/linkedGoal.weekly_target)*100));
            return(
              <div key={h.key} style={{border:'1.5px solid #d4af6a',borderRadius:13,padding:13,background:'#fdfaf3'}}>
                {/* Name on its own line, labels underneath, so nothing squashes together */}
                <div style={{display:'flex',alignItems:'center',gap:6,marginBottom:5,minWidth:0}}><span style={{fontSize:20}}>{h.emoji}</span><span style={{fontSize:13,fontWeight:500,lineHeight:1.3}}>{h.name}</span></div>
                <div style={{display:'flex',gap:5,flexWrap:'wrap',alignItems:'center',marginBottom:8}}>
                  {(()=>{ const p=pillarInfo(h); return p ? <span style={{fontSize:10,fontWeight:700,color:p.color,background:p.bg,borderRadius:99,padding:'2px 8px'}}>{p.icon} {p.label}</span> : null; })()}
                  <span style={{fontSize:10,color:'#c47a2a',fontWeight:700,background:'#fbf1df',borderRadius:99,padding:'2px 8px'}}>{linkedGoal.consecutive_weeks_hit === 0 && !streaks[h.key]?.longest_streak ? '🌱 building' : '🌱 re-proving'}</span>
                </div>
                <div style={{height:6,background:'#f0ede8',borderRadius:99,overflow:'hidden',marginBottom:7}}>
                  <div style={{height:'100%',width:`${pct}%`,background:'linear-gradient(90deg,#e8c890,#d4af6a)',borderRadius:99}}/>
                </div>
                <div style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}>
                  <span style={{fontSize:10,color:'#aaa'}}>{count} of {linkedGoal.weekly_target} this week</span>
                  <button onClick={()=>logLinkedGoalProgress(linkedGoal)}
                    style={{fontSize:10,fontWeight:600,color:'white',background:goalsLoggedToday.has(linkedGoal.id)?'#8aad8a':'#d4af6a',border:'none',borderRadius:99,padding:'4px 11px',cursor:'pointer',fontFamily:'DM Sans,sans-serif'}}>
                    {goalsLoggedToday.has(linkedGoal.id)
                      ? (linkedGoal.weekly_target >= 7 ? '✓ Done today' : '✓ Logged')
                      : '+ Log'}
                  </button>
                </div>
                <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginTop:6}}>
                  <button onClick={()=>{ if(window.confirm(`Release "${h.name}" for now? It moves to Saved for later, and you can bring it back anytime.`)) releaseHabitFromCard(h.key, linkedGoal.id); }}
                    style={{fontSize:10,color:'#ccc',background:'none',border:'none',cursor:'pointer',padding:0,textDecoration:'underline',fontFamily:'DM Sans,sans-serif'}}>
                    Release for now
                  </button>
                  <button onClick={()=>{
                    const next = window.prompt(`Current target: ${linkedGoal.weekly_target}x/week. Set a new higher target:`, linkedGoal.weekly_target + 1);
                    const n = parseInt(next);
                    if(n && n > linkedGoal.weekly_target){
                      import('../lib/goalsTasks').then(({increaseGoalTarget})=>{
                        increaseGoalTarget(linkedGoal.id, n).then(ok=>{
                          if(ok){ toast(`🎯 New target: ${n}x/week`); loadLinkedGoals(); }
                        });
                      });
                    }
                  }}
                    style={{fontSize:10,color:'#9a7a2a',background:'none',border:'none',cursor:'pointer',padding:0,textDecoration:'underline',fontFamily:'DM Sans,sans-serif'}}>
                    Push for more →
                  </button>
                </div>
              </div>
            );
          }

          // ── State 3: needs a goal set — prompt, not a checkbox ──
          if(needsGoalPrompt){
            return(
              <div key={h.key} style={{border:'1.5px dashed #c4a882',borderRadius:13,padding:13,background:'#fdf8f3'}}>
                <div style={{display:'flex',alignItems:'center',gap:6,marginBottom:8}}><span style={{fontSize:20,opacity:0.6}}>{h.emoji}</span><span style={{fontSize:13,fontWeight:500,color:'#a08860'}}>{h.name}</span></div>
                <p style={{fontSize:11,color:'#b09870',marginBottom:9}}>{isNewHabit ? 'How many days a week do you want to do this? Pick a target to start.' : 'Slipped a while back — pick a starting frequency to build it back up.'}</p>
                <div style={{display:'flex',gap:5,flexWrap:'wrap'}}>
                  {[1,2,3,4,5,7].map(n=>(
                    <button key={n} onClick={()=>setHabitGoalFrequency(h,n)} style={{fontSize:11,fontWeight:600,padding:'5px 10px',borderRadius:99,border:'1.5px solid #d4af6a',background:'white',color:'#9a7a2a',cursor:'pointer',fontFamily:'DM Sans,sans-serif'}}>{n===7?'Daily':`${n}x`}</button>
                  ))}
                </div>
                <button onClick={()=>{ if(window.confirm(`Release "${h.name}" for now? It moves to Saved for later, and you can bring it back anytime.`)) releaseHabitFromCard(h.key, null); }}
                  style={{marginTop:8,fontSize:10,color:'#ccc',background:'none',border:'none',cursor:'pointer',padding:0,textDecoration:'underline',fontFamily:'DM Sans,sans-serif'}}>
                  Release for now
                </button>
              </div>
            );
          }

          // ── State 1: normal — unchanged ──
          return(
            <div key={h.key} style={{border:`1.5px solid ${d?'#8aad8a':'#e8e4de'}`,borderLeft:h.ge>0?'3px solid #4ecb71':h.isCustom?'3px solid #d4af6a':`1.5px solid ${d?'#8aad8a':'#e8e4de'}`,borderRadius:13,padding:13,background:d?'#f3f8f3':'white',transition:'all 0.2s',position:'relative'}}>
              {h.isCustom&&<div style={{position:'absolute',top:8,right:8,fontSize:9,fontWeight:700,color:'#d4af6a',textTransform:'uppercase',letterSpacing:0.5}}>custom</div>}
              <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-start',marginBottom:7}}>
                <div style={{display:'flex',alignItems:'center',gap:6}}>
                  <span style={{fontSize:20,cursor:'pointer'}} onClick={()=>tapHabit(h)}>{h.emoji}</span>
                  {streak>0&&(
                    <div style={{display:'flex',alignItems:'center',gap:3,background:streak>=7?'#fff8e6':streak>=3?'#fff3e0':'#f7f3ed',border:`1px solid ${streak>=7?'#d4af6a':streak>=3?'#e8a43a':'#e8e4de'}`,borderRadius:99,padding:'2px 7px'}}>
                      <span style={{fontSize:10}}>{streak>=7?'🔥':streak>=3?'⚡':'🌱'}</span>
                      <span style={{fontSize:10,fontWeight:700,color:streak>=7?'#d4af6a':streak>=3?'#c47a20':'#888'}}>{streak}d</span>
                    </div>
                  )}
                </div>
                <div style={{display:'flex',alignItems:'center',gap:6}}>
                  {(
                    <button onClick={e=>{e.stopPropagation();if(window.confirm(`Save "${h.name}" for later? It leaves today's steps, and you can bring it back anytime.`)) removeHabit(h.key);}}
                      title="Save for later"
                      style={{width:18,height:18,borderRadius:'50%',border:'1px solid #e8e4de',background:'white',cursor:'pointer',fontSize:10,color:'#bbb',display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0,transition:'all 0.2s'}}
                      onMouseOver={e=>{e.currentTarget.style.borderColor='#e07070';e.currentTarget.style.color='#e07070';}}
                      onMouseOut={e=>{e.currentTarget.style.borderColor='#e8e4de';e.currentTarget.style.color='#bbb';}}>✕</button>
                  )}
                  <div onClick={()=>tapHabit(h)} style={{width:21,height:21,borderRadius:'50%',border:`2px solid ${d?'#8aad8a':'#e8e4de'}`,background:d?'#8aad8a':'white',display:'flex',alignItems:'center',justifyContent:'center',fontSize:11,color:d?'white':'transparent',cursor:'pointer'}}>✓</div>
                </div>
              </div>
              <div onClick={()=>tapHabit(h)} style={{cursor:'pointer'}}>
                <div style={{fontSize:13,fontWeight:500,marginBottom:5}}>{h.name}{(()=>{ const r=repeatOf(`habit:${h.key}`, h.name, d); return r.n>1 ? <span style={{marginLeft:6,fontSize:10,fontWeight:700,color:'#5a7a5a',background:'#f0f7f0',borderRadius:99,padding:'2px 7px'}}>{r.done}/{r.n}</span> : null; })()}</div>
                <div style={{display:'flex',gap:6,flexWrap:'wrap',alignItems:'center'}}>
                  {(()=>{ const p=pillarInfo(h); return p ? <span style={{fontSize:10,fontWeight:700,color:p.color,background:p.bg,borderRadius:99,padding:'2px 8px'}}>{p.icon} {p.label}</span> : null; })()}
                  {h.time&&<span style={{fontSize:10,color:'#888'}}>{h.time}</span>}
                  <span style={{fontSize:10,color:'#d4af6a',fontWeight:600}}>+{h.coins} 🪙</span>
                  {h.ge>0&&<span style={{fontSize:10,color:'#38a855',fontWeight:600}}>+{h.ge} ⚡</span>}
                  {longest>0&&<span style={{fontSize:10,color:'#aaa'}}>best: {longest}d</span>}
                </div>
              </div>
              {longest>0&&(
                <button onClick={e=>{e.stopPropagation();setStreakHistoryHabit(h);setStreakHistoryOpen(true);}}
                  style={{width:'100%',marginTop:8,padding:'6px',background:'transparent',border:'1px dashed #e8e4de',borderRadius:8,fontSize:10,fontWeight:600,color:'#888',cursor:'pointer',fontFamily:'DM Sans,sans-serif',transition:'all 0.2s'}}
                  onMouseOver={e=>{e.currentTarget.style.borderColor='#8aad8a';e.currentTarget.style.color='#5a7a5a';}}
                  onMouseOut={e=>{e.currentTarget.style.borderColor='#e8e4de';e.currentTarget.style.color='#888';}}>
                  📊 View streak history
                </button>
              )}
            </div>
          );
  };
  const StepCardsGrid=(list)=>(
    <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(230px,1fr))',gap:10}}>
      {list.map(h=>HabitCard(h))}
    </div>
  );
  const RemovedSteps=()=>(
    <>
      {savedForLater.length>0&&(
        <div style={{marginTop:14,padding:'10px 14px',background:'#fdf8f3',border:'1px solid #e8d9c4',borderRadius:12}}>
          <div style={{fontSize:10,fontWeight:600,textTransform:'uppercase',letterSpacing:1,color:'#c4a882',marginBottom:8}}>Saved for later</div>
          <div style={{display:'flex',flexWrap:'wrap',gap:6}}>
            {savedForLater.map(h=>(
              <button key={h.key} onClick={()=>restoreHabit(h.key)}
                style={{display:'flex',alignItems:'center',gap:5,padding:'4px 10px',background:'white',border:'1px solid #e8d9c4',borderRadius:99,fontSize:11,color:'#888',cursor:'pointer',fontFamily:'DM Sans,sans-serif',transition:'all 0.2s'}}
                onMouseOver={e=>e.currentTarget.style.borderColor='#8aad8a'}
                onMouseOut={e=>e.currentTarget.style.borderColor='#e8d9c4'}>
                {h.emoji} {h.name} <span style={{color:'#8aad8a',fontWeight:700}}>+ bring back</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  );
  const StepsProgressBar=()=>(
      <div style={{marginTop:14,padding:'11px 14px',background:'#f7f3ed',borderRadius:12}}>
        <div style={{display:'flex',justifyContent:'space-between',fontSize:12,marginBottom:5}}><span>Today&apos;s Progress</span><span style={{fontWeight:600}}>{doneCount}/{allHabits.length} complete</span></div>
        <div style={{height:7,background:'#e8e4de',borderRadius:99,overflow:'hidden'}}><div style={{height:'100%',width:`${pct}%`,background:'linear-gradient(90deg,#8aad8a,#5a7a5a)',borderRadius:99,transition:'width 0.5s'}}/></div>
      </div>
  );

  const Sidebar=()=>(
    <>
      <button onClick={()=>setSidebarOpen(o=>!o)} title={sidebarOpen?'Collapse':'Expand'}
        style={{position:'fixed',top:'50%',transform:'translateY(-50%)',left:sidebarOpen?220:0,width:20,height:48,borderRadius:'0 8px 8px 0',background:'#1a2e1a',border:'1.5px solid #2d5a2d',borderLeft:'none',cursor:'pointer',fontSize:11,color:'#7ac47a',zIndex:200,display:'flex',alignItems:'center',justifyContent:'center',transition:'left 0.25s ease',boxShadow:'2px 0 8px rgba(0,0,0,0.2)'}}>
        {sidebarOpen?'‹':'›'}
      </button>
      <nav style={{position:'fixed',left:0,top:0,bottom:0,width:sidebarOpen?220:0,background:'#1a2e1a',display:'flex',flexDirection:'column',padding:sidebarOpen?'20px 12px 24px':'0',gap:4,zIndex:100,overflow:'hidden',transition:'width 0.25s ease',boxShadow:sidebarOpen?'2px 0 16px rgba(0,0,0,0.15)':'none'}}>
        {sidebarOpen && (
          <>
            <div style={{height:44,marginBottom:8}}/>
            {NAV.filter(n => !n.adminOnly || isAdmin).map(n=>{
              const active = tab===n.key || groupOf(tab)===n.key;
              const go = ()=>{
                if(n.key==='more'){ setTab(canSchedule ? 'planner' : 'community'); return; }
                if(n.key==='companion'){ setCompanionView('companion'); }
                setTab(n.key);
              };
              return(
              <button key={n.key} onClick={go} title={n.label}
                style={{width:'100%',height:44,borderRadius:12,background:active?'#2d5a2d':'transparent',border:'none',cursor:'pointer',fontSize:14,display:'flex',alignItems:'center',gap:12,padding:'0 14px',color:active?'white':'#6a9a6a',transition:'all 0.2s',position:'relative',fontFamily:'DM Sans,sans-serif',fontWeight:active?600:400}}>
                <span style={{fontSize:18,flexShrink:0}}>{n.icon}</span>
                <span>{n.label}</span>
                {isFree && !FREE_TABS.includes(n.key) && <span style={{marginLeft:'auto',fontSize:11,opacity:0.7}}>🔒</span>}
                {n.key==='community'&&<div style={{position:'absolute',top:10,left:26,width:7,height:7,background:'#e07070',borderRadius:'50%',border:'2px solid #1a2e1a'}}/>}
              </button>
              );
            })}
            <div style={{flex:1}}/>

            <button onClick={()=>setTab('settings')}
              style={{width:'100%',height:44,borderRadius:12,background:tab==='settings'?'#2d5a2d':'transparent',border:'none',cursor:'pointer',fontSize:14,display:'flex',alignItems:'center',gap:12,padding:'0 14px',color:tab==='settings'?'white':'#6a9a6a',fontFamily:'DM Sans,sans-serif',fontWeight:tab==='settings'?600:400}}>
              <span style={{fontSize:18}}>⚙️</span><span>Settings</span>
            </button>
          </>
        )}
      </nav>
    </>
  );

  const TopBar=({title,sub})=>(
    <div style={{background:'white',borderBottom:'1px solid #e8e4de',padding:'13px 26px',paddingTop:'max(13px, calc(13px + env(safe-area-inset-top)))',display:'flex',alignItems:'center',justifyContent:'space-between',position:'sticky',top:0,zIndex:50,flexWrap:'wrap',gap:10}}>
      <div>
        <h2 style={{fontFamily:'Instrument Serif,serif',fontSize:21,fontWeight:400,color:'#1a1a1a'}}>{title}</h2>
        {sub&&<p style={{fontSize:12,color:'#888',marginTop:1}}>{sub}</p>}
      </div>
      <div style={{display:'flex',gap:10,alignItems:'center'}}>
        <button onClick={()=>setFeedbackOpen(true)}
          style={{display:'flex',alignItems:'center',gap:6,background:'#f7f3ed',border:'1.5px solid #e8e4de',borderRadius:99,padding:'6px 14px',cursor:'pointer',fontSize:13,fontWeight:500,color:'#888',fontFamily:'DM Sans,sans-serif',transition:'all 0.2s'}}
          onMouseOver={e=>e.currentTarget.style.borderColor='#8aad8a'}
          onMouseOut={e=>e.currentTarget.style.borderColor='#e8e4de'}>
          ⭐ Feedback
        </button>
        <div onClick={()=>{ setCompanionView('decorate'); setTab('companion'); }} style={{display:'flex',alignItems:'center',gap:6,background:'#f7f3ed',border:'1.5px solid #e8e4de',borderRadius:99,padding:'6px 14px',cursor:'pointer',fontSize:13,fontWeight:600}}>
          🪙 {coins.toLocaleString()}
        </div>
        <div onClick={()=>setDonateOpen(true)} style={{display:'flex',alignItems:'center',gap:6,background:'#f0fdf4',border:'1.5px solid #4ecb71',borderRadius:99,padding:'6px 14px',cursor:'pointer',fontSize:13,fontWeight:600,color:'#276a3a'}}>
          ⚡ {ge} GE
        </div>
      </div>
    </div>
  );

  // Compact companion entry on Home — taps through to the Companion page.
  // ── Six pillars: one source for the Home cards, the header count and the
  // "full marks" panel on the avatar.
  function pillarStatus(){
    let meals=0;
    try{
      const tk=new Date().toISOString().split('T')[0];
      const foods=(JSON.parse(localStorage.getItem('bloom-nourish-foods')||'{}')[tk])||[];
      meals=new Set(foods.map(f=>f.mealId||f.meal||f.id)).size;
    }catch{}
    const n=(k)=>Number(manualStats[k]||0);
    return [
      {key:'sleep',      icon:'😴',label:'Sleep',      met:PILLAR_THRESHOLDS.sleep.hit(n('sleep')),            open:()=>{ setSleepEditEntry(todaySleep||null); setSleepLogOpen(true); }},
      {key:'movement',   icon:'🏃',label:'Movement',   met:PILLAR_THRESHOLDS.movement.hit(n('movement')),      open:()=>setStatsLogOpen('movement')},
      {key:'nourish',    icon:'🥗',label:'Nourish',    met:meals>0,                                             open:()=>setTab('nourish'), meals},
      {key:'mindfulness',icon:'🧘',label:'Mindfulness',met:PILLAR_THRESHOLDS.mindfulness.hit(n('mindfulness')),open:()=>setStatsLogOpen('mindfulness')},
      {key:'water',      icon:'💧',label:'Hydration',  met:PILLAR_THRESHOLDS.water.hit(n('water')),            open:()=>setStatsLogOpen('water')},
      {key:'connection', icon:'🤝',label:'Connection', met:connToday.length>0,                                  open:()=>setConnectionOpen(true)},
    ];
  }

  // "Full marks" overview on the avatar: what's counting toward health today
  // and what's still needed for 100%. Each pillar chip opens its logger.
  const FullMarks=({ dark=false })=>{
    const ps=pillarStatus();
    const covered=ps.filter(p=>p.met).length;
    const cap=corePillarsCap(manualStats);
    const missing=ps.filter(p=>!p.met).map(p=>p.label.toLowerCase());
    const habitsLeft=Math.max(0,allHabits.length-doneCount);
    return(
      <div onClick={e=>e.stopPropagation()} style={{background:'rgba(255,255,255,0.7)',border:'1px solid rgba(181,206,181,0.9)',borderRadius:14,padding:'10px 11px',margin:'4px 0 10px',textAlign:'left'}}>
        <div style={{display:'flex',justifyContent:'space-between',alignItems:'baseline',marginBottom:7}}>
          <span style={{fontSize:10,fontWeight:700,textTransform:'uppercase',letterSpacing:'0.8px',color:'#5a7a5a'}}>Full marks today</span>
          <span style={{fontSize:11,fontWeight:700,color:covered===6?'#3a6a3a':'#888'}}>{covered}/6 pillars</span>
        </div>
        <div style={{display:'grid',gridTemplateColumns:'repeat(6,1fr)',gap:4,marginBottom:8}}>
          {ps.map(p=>(
            <button key={p.key} onClick={p.open} title={`${p.label}${p.met?' — covered':' — tap to log'}`} aria-label={`${p.label}${p.met?' covered':' not yet covered'}`}
              style={{position:'relative',height:30,borderRadius:9,border:`1.5px solid ${p.met?'#8aad8a':'#e0dbd2'}`,background:p.met?'#eef6ee':'white',cursor:'pointer',fontSize:14,padding:0,opacity:p.met?1:0.75}}>
              {p.icon}
              {p.met&&<span style={{position:'absolute',top:-5,right:-5,width:13,height:13,borderRadius:'50%',background:'#8aad8a',color:'white',fontSize:8,fontWeight:700,display:'flex',alignItems:'center',justifyContent:'center'}}>✓</span>}
            </button>
          ))}
        </div>
        <div style={{fontSize:10.5,color:'#555',lineHeight:1.5}}>
          {cap>=100
            ? <>✨ Max health today is <strong>100%</strong> — everything unlocked.</>
            : <>Max health today <strong style={{color:'#a4532e'}}>{cap}%</strong> · still to do: {missing.join(', ')}.</>}
          {habitsLeft>0 && <> {habitsLeft} habit{habitsLeft>1?'s':''} left (+3 each).</>}
        </div>
        <button onClick={()=>setHealthInfoOpen(true)} style={{marginTop:6,fontSize:10.5,fontWeight:600,color:'#5a7a5a',background:'none',border:'none',padding:0,cursor:'pointer',fontFamily:'DM Sans,sans-serif'}}>What’s helping &amp; hurting ›</button>
      </div>
    );
  };

  const CompanionTile=()=>{
    const baseEyes=(avatarEyes==='glasses'||avatarEyes==='sunglasses')?avatarEyes:'open';
    const {mouth:mM,eyes:mE}=getMoodExpression(health,baseEyes,{isRestDay:isRestDayToday});
    const p=new URLSearchParams();
    p.set('seed',name||'wellness');p.set('skinColor',avatarSkin);p.set('hair',avatarHair);
    p.set('hairColor',avatarHairColor);p.set('eyes',mE);p.set('mouth',mM);
    p.set('backgroundColor',avatarBg);p.set('body',avatarAccessory||'rounded');p.set('facialHairProbability','0');
    const url=`https://api.dicebear.com/9.x/personas/svg?${p.toString()}`;
    const cs=SCENES.find(s=>s.key===avatarScene)||SCENES[0];
    // Nourish fullness from today's log
    let fullness=0;
    try{
      const all=JSON.parse(localStorage.getItem('bloom-nourish')||'{}');
      const tk=new Date().toISOString().split('T')[0];
      const d=all[tk]||{categories:[],meals:{}};
      const M={whole:25,mixed:22,processed:18,skipped:15};
      const mp=['breakfast','lunch','dinner'].reduce((s,x)=>s+(M[d.meals?.[x]]||0),0);
      const cp=(Math.min((d.categories||[]).length,5)/5)*25;
      fullness=Math.min(100,Math.round(mp+cp));
    }catch{}
    const nourishLabel=fullness>=80?'Well nourished 🌿':fullness>=40?'Nicely nourished':'Needs nourishing 🍽️';
    const nourishColor=fullness>=80?'linear-gradient(90deg,#70c070,#4ea84e)':fullness>=40?'linear-gradient(90deg,#e8b84a,#d4a030)':'linear-gradient(90deg,#e07070,#c04040)';
    return(
      <div onClick={()=>{setCompanionView('companion');setTab('companion');}}
        style={{background:cs.gradient,border:'1.5px solid #b5ceb5',borderRadius:20,padding:18,textAlign:'center',cursor:'pointer',transition:'transform 0.15s'}}
        onMouseOver={e=>e.currentTarget.style.transform='translateY(-2px)'}
        onMouseOut={e=>e.currentTarget.style.transform='translateY(0)'}>
        <div style={{position:'relative',width:96,height:96,margin:'0 auto 10px'}}>
          <div style={{width:96,height:96,borderRadius:'50%',background:'linear-gradient(135deg,#c8ddc8,#a8c4a8)',display:'flex',alignItems:'center',justifyContent:'center',border:'3px solid rgba(255,255,255,0.7)',boxShadow:'0 6px 20px rgba(90,122,90,0.18)',overflow:'hidden',animation:'breathe 4s ease-in-out infinite'}}>
            <object type="image/svg+xml" data={url} style={{width:'100%',height:'100%',objectFit:'cover',pointerEvents:'none'}}><span style={{fontSize:40}}>🧑‍🌿</span></object>
          </div>
          {/* Accessory overlay — scaled to 96px tile */}
          {equipped?.item_key && (
            <div style={{position:'absolute',inset:0,pointerEvents:'none',zIndex:2}}>
              <AvatarAccessoryOverlay itemKey={equipped.item_key} size={96}/>
            </div>
          )}
          <div style={{position:'absolute',bottom:2,right:2,background:'#d4af6a',color:'white',fontSize:10,fontWeight:700,padding:'2px 7px',borderRadius:8,zIndex:3}}>Lv.{level}</div>
        </div>
        <div style={{fontFamily:'Instrument Serif,serif',fontSize:16,marginBottom:8}}>{name}</div>
        {[
          {label:'❤️ Health',val:health,fill:health>60?'linear-gradient(90deg,#70c070,#4ea84e)':health>30?'linear-gradient(90deg,#e8b84a,#d4a030)':'linear-gradient(90deg,#e07070,#c04040)'},
          {label:'🍽️ Nourish',val:fullness,fill:nourishColor,sub:nourishLabel},
        ].map(b=>(
          <div key={b.label} style={{textAlign:'left',marginBottom:7,cursor:b.label.includes('Health')?'pointer':'default'}}
            {...(b.label.includes('Health')?{role:'button',tabIndex:0,title:'See what’s helping and hurting',onClick:()=>setHealthInfoOpen(true),onKeyDown:e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();setHealthInfoOpen(true);}}}:{})}>
            <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',fontSize:13,fontWeight:700,marginBottom:4}}><span>{b.label}{b.label.includes('Health')&&<span style={{display:'inline-block',marginLeft:6,fontSize:11,fontWeight:700,color:'white',background:'#3f9a3f',borderRadius:99,padding:'2px 9px',verticalAlign:'middle'}}>details</span>}</span><span>{b.val}%</span></div>
            <div style={{height:5,background:'rgba(0,0,0,0.1)',borderRadius:99,overflow:'hidden'}}><div style={{height:'100%',width:`${b.val}%`,background:b.fill,borderRadius:99,transition:'width 0.8s'}}/></div>
          </div>
        ))}
        <div style={{display:'flex',gap:6,marginBottom:10}}>
          {[{v:coins.toLocaleString(),l:'🪙',c:'#d4af6a'},{v:ge,l:'⚡',c:'#38a855'}].map(x=>(
            <div key={x.l} style={{flex:1,background:'rgba(255,255,255,0.6)',borderRadius:9,padding:'6px 4px'}}><div style={{fontSize:13,fontWeight:700,fontFamily:'Syne,sans-serif',color:x.c}}>{x.v}</div><div style={{fontSize:9,color:'#888'}}>{x.l}</div></div>
          ))}
        </div>
        <div style={{fontSize:11,color:'#5a7a5a',fontWeight:600,background:'rgba(255,255,255,0.55)',border:'1px solid #b5ceb5',borderRadius:99,padding:'6px 12px'}}>Visit your companion →</div>
      </div>
    );
  };

  // Small row at the foot of each pillar card: planned time + "＋ Plan"
  const PlanRow=({ pillarKey, label, icon })=>{
    const t=getPlannedTimes()[pillarKey];
    const how=getTodayHow(pillarKey);
    return(
      <div style={{marginTop:7}}>
        {how && <div style={{fontSize:10.5,color:'#3a6a3a',fontWeight:600,marginBottom:4,lineHeight:1.3}}>🎯 {how.label}</div>}
        <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:4}}>
          <span style={{fontSize:10,color:'#5a7a5a',fontWeight:600}}>{t?`⏰ ${fmtTime(t)}`:''}</span>
          <button onClick={e=>{e.stopPropagation(); setPlanPillar({key:pillarKey,label,icon});}} aria-label={`Plan ${label}`}
            style={{fontSize:10,fontWeight:600,color:'#5a7a5a',background:'#f3f8f3',border:'1px solid #cfdccf',borderRadius:99,padding:'2px 8px',cursor:'pointer',fontFamily:'DM Sans,sans-serif'}}>＋ Plan</button>
        </div>
      </div>
    );
  };

  // Plan baby steps (program + custom habits) in the shape Today's steps uses.
  // Mirrors HabitCard's three states so nothing changes about how they log.
  const planStepModels = allHabits.map(h=>{
    const base = { key:h.key, name:h.name, emoji:h.emoji, pillar:pillarForHabit(h) };
    const linkedGoal = linkedGoalsByHabitKey[h.key];
    if(linkedGoal && linkedGoal.state==='goal'){
      const count = linkedGoalWeekCounts[linkedGoal.id]||0;
      const isDone = goalsLoggedToday.has(linkedGoal.id);
      return { ...base, kind:'weekly', done:isDone, repeat:repeatOf(`habit:${h.key}`, h.name, isDone), sub:`${count} of ${linkedGoal.weekly_target} this week`, onTap:()=>withRepeat(`habit:${h.key}`, h.name, isDone, ()=>logLinkedGoalProgress(linkedGoal)), onRelease:()=>releaseHabitFromCard(h.key, linkedGoal.id) };
    }
    const isNewHabit = !linkedGoal && !streaks[h.key]?.longest_streak;
    if(!linkedGoal && (isHabitStale(h.key) || isNewHabit)){
      return { ...base, kind:'pick', sub:isNewHabit ? 'How many days a week?' : 'Slipped a while back. How many days a week to rebuild?', onPick:(n)=>setHabitGoalFrequency(h,n), onRelease:()=>releaseHabitFromCard(h.key, null) };
    }
    const streak = streaks[h.key]?.current_streak||0;
    return { ...base, kind:'check', done:done.includes(h.key), repeat:repeatOf(`habit:${h.key}`, h.name, done.includes(h.key)), sub:[h.isCustom?'Your own step':null, streak?`${streak}d streak`:null, `+${h.coins} 🪙`].filter(Boolean).join(' · '), onTap:()=>tapHabit(h), onRelease:()=>removeHabit(h.key) };
  });

  const TabDashboard=()=>{
    const today=new Date();
    const wdays=Array.from({length:7},(_,i)=>{
      const d=new Date(today);
      d.setDate(today.getDate()-today.getDay()+i);
      const dateStr=d.toISOString().split('T')[0];
      const completedKeys=weeklyData[dateStr]||[];
      const completedCount=completedKeys.length;
      return{ n:['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][d.getDay()], num:d.getDate(), today:d.toDateString()===today.toDateString(), dateStr, completedCount, totalHabits:allHabits.length };
    });
    return(
      <div style={{padding:'22px 26px',maxWidth:1200}}>
        <div style={{marginBottom:20}}>
          <h1 style={{fontFamily:'Instrument Serif,serif',fontSize:28,fontWeight:400,color:'#1a1a1a',marginBottom:4}}>Good morning, {name} ✨</h1>
          <p style={{fontSize:13,color:'#888'}}>{sustainMode?'🌟 Sustain Mode':`Week ${week} of 4`} · Day {day} · {Math.max(0, allHabits.length - doneCount)} plan steps left</p>
          </div>

        {/* Rest day sits at the top — it changes tonight's health dip for the whole day */}
        <div style={{marginBottom:16,maxWidth:640}}><RestDayToggle onToast={toast} compact/></div>
        {access?.program && access.tier==='program' && <div style={{marginBottom:16,maxWidth:640}}><ProgramBanner access={access} onUpgrade={openUpgrade}/></div>}
        

        
        <div style={{display:'grid',gridTemplateColumns:'250px 1fr',gap:18,alignItems:'start'}} className="dash-main-grid">
          <div style={{display:'flex',flexDirection:'column',gap:16}}>{isFree ? <RestingCompanion onUpgrade={openUpgrade}/> : CompanionTile()}</div>
          <div style={{display:'flex',flexDirection:'column',gap:16}}>
            {(()=>{
              let meals=0;
              try{ const tk=new Date().toISOString().split('T')[0]; meals=((JSON.parse(localStorage.getItem('bloom-nourish-foods')||'{}')[tk])||[]).length; }catch{}
              const covered=[
                PILLAR_THRESHOLDS.sleep.hit(Number(manualStats.sleep||0)),
                PILLAR_THRESHOLDS.movement.hit(Number(manualStats.movement||0)),
                meals>0,
                PILLAR_THRESHOLDS.mindfulness.hit(Number(manualStats.mindfulness||0)),
                PILLAR_THRESHOLDS.water.hit(Number(manualStats.water||0)),
                connToday.length>0,
              ].filter(Boolean).length;
              return (
                <div style={{display:'flex',justifyContent:'space-between',alignItems:'baseline',marginBottom:-6}}>
                  <div style={{fontSize:10,fontWeight:600,textTransform:'uppercase',letterSpacing:'1.2px',color:'#888'}}>Today&apos;s 6 pillars</div>
                  <div style={{fontSize:12,fontWeight:600,color:covered===6?'#3a6a3a':'#888'}}>{covered}/6 covered{covered===6?' 🌟':''}</div>
                </div>
              );
            })()}
            <div style={{display:'grid',gridTemplateColumns:'repeat(3,1fr)',gap:12}} className="stats-row">
              {/* Sleep card — richer than the other pillars */}
              <div
                onClick={()=>{ setSleepEditEntry(todaySleep||null); setSleepLogOpen(true); }}
                style={{background:'white',border:`1.5px solid ${todaySleep?'#8a7a9e':'#e8e4de'}`,borderRadius:16,padding:16,cursor:'pointer',transition:'all 0.2s',gridColumn:'span 1'}}
                onMouseOver={e=>e.currentTarget.style.borderColor='#8a7a9e'}
                onMouseOut={e=>e.currentTarget.style.borderColor=todaySleep?'#8a7a9e':'#e8e4de'}
              >
                <div style={{fontSize:18,marginBottom:4}}>😴</div>
                {todaySleep ? (
                  <>
                    <div style={{fontFamily:'Syne,sans-serif',fontSize:16,fontWeight:700,color:'#8a7a9e'}}>
                      {(()=>{
                        const bed=new Date(todaySleep.bedtime);
                        const wake=new Date(todaySleep.wake_time);
                        const h=Math.floor((wake-bed)/3600000);
                        const m=Math.round(((wake-bed)%3600000)/60000);
                        return m?`${h}h ${m}m`:`${h}h`;
                      })()}
                    </div>
                    <div style={{fontSize:10,color:'#8a7a9e',fontWeight:600,marginTop:1}}>
                      ⭐ {todaySleep.quality_score}/10
                    </div>
                    <div style={{fontSize:10,color:'#aaa',marginTop:2}}>
                      {(()=>{
                        const bed=new Date(todaySleep.bedtime);
                        const h=bed.getHours(),m=bed.getMinutes();
                        return `${h>12?h-12:h||12}:${String(m).padStart(2,'0')}${h>=12?'pm':'am'}`;
                      })()} → {(()=>{
                        const wake=new Date(todaySleep.wake_time);
                        const h=wake.getHours(),m=wake.getMinutes();
                        return `${h>12?h-12:h||12}:${String(m).padStart(2,'0')}${h>=12?'pm':'am'}`;
                      })()}
                    </div>
                  </>
                ) : (
                  <>
                    <div style={{fontFamily:'Syne,sans-serif',fontSize:19,fontWeight:700,color:'#ccc'}}>—</div>
                    <div style={{fontSize:11,color:'#888',marginTop:1}}>Sleep</div>
                    <div style={{fontSize:10,color:'#aaa',marginTop:3}}>tap to log</div>
                  </>
                )}
                {PlanRow({ pillarKey:"sleep", label:"Sleep", icon:"😴" })}
              </div>

              {/* The other five pillars — each opens its own logger */}
              {(()=>{
                // Nourish: meals logged today (Nourish tab owns the logging)
                let meals=0;
                try{
                  const tk=new Date().toISOString().split('T')[0];
                  const foods=(JSON.parse(localStorage.getItem('bloom-nourish-foods')||'{}')[tk])||[];
                  meals=new Set(foods.map(f=>f.mealId||f.meal||f.id)).size;
                }catch{}
                const withOthers=connToday.filter(c=>c.kind==='others').length;
                const withSelf=connToday.length-withOthers;
                const cards=[
                  {key:'movement',icon:'🏃',v:manualStats.movement?`${manualStats.movement} min`:'—',l:'Movement',met:PILLAR_THRESHOLDS.movement.hit(Number(manualStats.movement||0)),open:()=>setStatsLogOpen('movement')},
                  {key:'nourish',icon:'🥗',v:meals?`${meals} meal${meals>1?'s':''}`:'—',l:'Nourish',met:meals>0,open:()=>setTab('nourish'),sub:meals?'logged · open Nourish':'tap to log a meal'},
                  {key:'mindfulness',icon:'🧘',v:manualStats.mindfulness?`${manualStats.mindfulness} min`:'—',l:'Mindfulness',met:PILLAR_THRESHOLDS.mindfulness.hit(Number(manualStats.mindfulness||0)),open:()=>setStatsLogOpen('mindfulness')},
                  {key:'water',icon:'💧',v:manualStats.water?`${manualStats.water}L`:'—',l:'Hydration',met:PILLAR_THRESHOLDS.water.hit(Number(manualStats.water||0)),open:()=>setStatsLogOpen('water')},
                  {key:'connection',icon:'🤝',v:connToday.length?`${connToday.length} moment${connToday.length>1?'s':''}`:'—',l:'Connection',met:connToday.length>0,open:()=>setConnectionOpen(true),
                    sub:connToday.length?[withOthers&&`${withOthers} with others`,withSelf&&`${withSelf} with self`].filter(Boolean).join(' · '):'tap to log'},
                ];
                return cards.map(x=>(
                  <div key={x.l} onClick={()=>askHow(x.key,x.l,x.icon,x.open)} style={{background:x.met?'#f8fcf8':'white',border:`1.5px solid ${x.met?'#8aad8a':'#e8e4de'}`,borderRadius:16,padding:16,cursor:'pointer',transition:'all 0.2s',position:'relative'}}
                    onMouseOver={e=>e.currentTarget.style.borderColor='#8aad8a'}
                    onMouseOut={e=>e.currentTarget.style.borderColor=x.met?'#8aad8a':'#e8e4de'}>
                    {x.met&&<div style={{position:'absolute',top:10,right:10,width:18,height:18,borderRadius:'50%',background:'#8aad8a',color:'white',fontSize:10,fontWeight:700,display:'flex',alignItems:'center',justifyContent:'center'}}>✓</div>}
                    <div style={{fontSize:18,marginBottom:6}}>{x.icon}</div>
                    <div style={{fontFamily:'Syne,sans-serif',fontSize:19,fontWeight:700,color:x.v==='—'?'#ccc':'#1a1a1a'}}>{x.v}</div>
                    <div style={{fontSize:11,color:'#888',marginTop:1}}>{x.l}</div>
                    <div style={{fontSize:10,color:'#aaa',marginTop:3}}>{x.sub || (x.v==='—'?'tap to log':x.met?'covered today':'logged · keep going')}</div>
                    {PlanRow({ pillarKey:x.key, label:x.l, icon:x.icon })}
                  </div>
                ));
              })()}
            </div>

            {/* Free tier: pillars only. Everything below is paused (progress kept). */}
            {isFree && <FreeBanner access={access} onUpgrade={openUpgrade}/>}
            {!isFree && <>
            {/* Pillars first, then "find time" for what's left (scheduling — admin beta) */}
            {canSchedule && <DailySchedulingPrompt userId={userId} habits={allHabits} routines={routineList} chronotype={chronotype} />}

            {/* Weekly reflection button + admin test override */}
            <div style={{display:'flex',gap:8,alignItems:'center',flexWrap:'wrap'}}>
              <button
                onClick={()=>setProgressOpen(true)}
                style={{display:'flex',alignItems:'center',gap:8,padding:'10px 16px',background:'white',border:'1.5px solid #b5ceb5',borderRadius:99,cursor:'pointer',fontSize:13,fontWeight:600,color:'#3a6a3a',fontFamily:'DM Sans,sans-serif'}}
              >
                📊 My progress
              </button>
              <button
                onClick={openReflection}
                style={{display:'flex',alignItems:'center',gap:8,padding:'10px 16px',background:'linear-gradient(135deg,#f3f8f3,#f7f3ed)',border:'1.5px solid #b5ceb5',borderRadius:99,cursor:'pointer',fontSize:13,fontWeight:600,color:'#3a6a3a',fontFamily:'DM Sans,sans-serif'}}
              >
                ✨ This week&apos;s reflection
              </button>
              <span style={{fontSize:11,color:'#999'}}>
                {reflSchedule ? <>Prompts every {describeSchedule(reflSchedule)} · <button onClick={()=>{ setReflWeek(null); setReflAuto(false); setReflScheduleSetup(true); setWeeklyReflOpen(true); }} style={{fontSize:11,color:'#5a7a5a',background:'none',border:'none',padding:0,cursor:'pointer',textDecoration:'underline',fontFamily:'DM Sans,sans-serif'}}>change</button></> : 'No reflection day set yet — tap to choose one'}
              </span>
              {isAdmin && (
                <button
                  onClick={()=>{ setReflWeek(getWeekStartStr()); setReflAuto(false); setReflScheduleSetup(false); setWeeklyReflOpen(true); }}
                  style={{padding:'8px 12px',background:'#f0f0e8',border:'1px solid #ddd',borderRadius:99,cursor:'pointer',fontSize:11,color:'#888',fontFamily:'DM Sans,sans-serif'}}
                >
                  🧪 Test
                </button>
              )}
            </div>
            {suggestedHabits.length > 0 && (
              <div style={{background:'linear-gradient(135deg,#f3f8f3,#f7f3ed)',border:'1.5px solid #b5ceb5',borderRadius:20,padding:20}}>
                <div style={{fontSize:10,fontWeight:600,textTransform:'uppercase',letterSpacing:'1.2px',color:'#5a7a5a',marginBottom:4}}>Build Toward</div>
                <p style={{fontSize:12,color:'#7a8a7a',marginBottom:14}}>Prove one of these consistently and it becomes a real habit.</p>
                <div style={{display:'flex',flexWrap:'wrap',gap:8}}>
                  {suggestedHabits.map(sg=>(
                    <button key={sg.name} onClick={()=>adoptSuggestedHabit(sg)} title={sg.why}
                      style={{display:'flex',alignItems:'center',gap:6,padding:'10px 16px',background:'white',border:'1.5px solid #b5ceb5',borderRadius:99,cursor:'pointer',fontSize:13,fontWeight:600,color:'#3a6a3a',fontFamily:'DM Sans,sans-serif'}}>
                      {sg.emoji} {sg.name}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <TodaySteps userId={userId} toast={toast} onReward={rewardCoins} planSteps={planStepModels} style={quizStyle}
              saved={savedForLater.map(h=>({ key:h.key, name:h.name, emoji:h.emoji, onRestore:()=>restoreHabit(h.key) }))}
              headerExtra={EnergyChip()} weekLabel={sustainMode ? '🌟 Sustain Mode' : `Week ${week}`} onOpenGoals={()=>setTab('goals')}/>
            <div style={{marginTop:4}}><TabBadHabits onAdd={()=>setBadHabitOpen(true)} onToast={toast} hideRestDay scroll compact/></div>
            <div style={{background:'#2d5a2d',border:'1.5px solid #3a6a3a',borderRadius:20,padding:20,color:'white'}}>
                <div style={{fontSize:10,fontWeight:600,textTransform:'uppercase',letterSpacing:'1.2px',color:'#bcd8bc',marginBottom:14}}>Quick start a routine</div>
                <div style={{display:'flex',flexDirection:'column',gap:8}}>
                  {Object.entries(ROUTINES).map(([k,r])=>(
                    <button key={k} onClick={()=>startRoutine(k)} style={{display:'flex',alignItems:'center',gap:10,padding:'10px 13px',background:'rgba(255,255,255,0.1)',border:'1px solid rgba(255,255,255,0.16)',borderRadius:10,cursor:'pointer',color:'white',fontFamily:'DM Sans,sans-serif',fontSize:13,textAlign:'left',transition:'all 0.2s'}}>
                      <span style={{fontSize:18}}>{r.icon}</span>
                      <div><div style={{fontWeight:500}}>{r.label}</div><div style={{fontSize:10,color:'#bcd8bc'}}>{r.steps.reduce((a,s)=>a+s.duration,0)} min · {r.steps.length} steps</div></div>
                    </button>
                  ))}
                </div>
              </div>
            <div style={{background:'white',border:'1.5px solid #e8e4de',borderRadius:20,padding:20}}>
              <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:12}}>
                <div style={{fontSize:10,fontWeight:600,textTransform:'uppercase',letterSpacing:'1.2px',color:'#888'}}>
                  Week at a Glance · {sustainMode?'🌟 Sustain Mode':`Week ${week} of 4`}
                </div>
                <div style={{fontSize:10,color:'#aaa'}}>Tap a past day to edit</div>
              </div>
              <div style={{display:'grid',gridTemplateColumns:'repeat(7,1fr)',gap:6}}>
                {wdays.map(d=>{
                  const allDone=d.completedCount===d.totalHabits&&d.totalHabits>0;
                  const isPast=!d.today&&new Date(d.dateStr+'T12:00:00')<new Date();
                  const hasBacklog=isPast&&!allDone&&d.totalHabits>0;
                  return(
                    <div key={d.num}
                      onClick={()=>{ if(isPast||d.today){ openBacklog(d.dateStr); } }}
                      style={{borderRadius:10,padding:'8px 4px',textAlign:'center',border:`1.5px solid ${d.today?'#8aad8a':allDone?'#b5ceb5':hasBacklog?'#e8c890':'#e8e4de'}`,background:d.today?'#f3f8f3':allDone?'#f8fcf8':hasBacklog?'#fdf8f0':'white',cursor:(isPast||d.today)?'pointer':'default',position:'relative'}}>
                      {hasBacklog&&<div style={{position:'absolute',top:3,right:4,width:5,height:5,borderRadius:'50%',background:'#e8a84a'}}/>}
                      <div style={{fontSize:9,color:'#888',textTransform:'uppercase',letterSpacing:'0.5px'}}>{d.n}</div>
                      <div style={{fontWeight:600,fontSize:13,marginTop:2,marginBottom:4,color:d.today?'#5a7a5a':allDone?'#8aad8a':'#2a2a2a'}}>{d.num}</div>
                      <div style={{display:'flex',justifyContent:'center',alignItems:'center',gap:2,flexWrap:'wrap'}}>
                        {d.completedCount>0&&<div style={{fontSize:9,fontWeight:700,color:allDone?'#8aad8a':'#d4af6a'}}>{allDone?'✓':d.completedCount}</div>}
                        {!allDone&&d.completedCount===0&&<div style={{width:4,height:4,borderRadius:'50%',background:'#e8e4de'}}/>}
                      </div>
                    </div>
                  );
                })}
              </div>
              {/* Backlog legend */}
              {wdays.some(d=>{ const isPast=!d.today&&new Date(d.dateStr+'T12:00:00')<new Date(); return isPast&&!( d.completedCount===d.totalHabits&&d.totalHabits>0)&&d.totalHabits>0; })&&(
                <div style={{marginTop:10,display:'flex',alignItems:'center',gap:6,fontSize:10,color:'#c4880a'}}>
                  <div style={{width:5,height:5,borderRadius:'50%',background:'#e8a84a',flexShrink:0}}/>
                  Days with incomplete habits — tap to fill in the backlog (no coins for backlogged entries)
                </div>
              )}
            </div>
            </>}
            {userId === ADMIN_USER_ID && <DashboardPostCard/>}
          </div>
        </div>
      </div>
    );
  };

  // ── About — plain-language explainer + a slot for a screen-recording walk-
  // through video. Edit ABOUT_VIDEO_URL below once you've recorded one —
  // paste a YouTube embed URL (https://www.youtube.com/embed/VIDEO_ID) or a
  // direct video file link. Leave it empty and the placeholder shows instead.
  // Same video can double as marketing content elsewhere — no separate cut needed.
  const ABOUT_VIDEO_URL = '';

  const TabAbout=()=>(
    <div style={{padding:'22px 26px',maxWidth:760}}>
      <div style={{background:'white',border:'1.5px solid #e8e4de',borderRadius:20,padding:'20px 24px',marginBottom:20}}>
        <div style={{aspectRatio:'16/9',background:'#1a1a16',borderRadius:14,marginBottom:18,display:'flex',alignItems:'center',justifyContent:'center',overflow:'hidden'}}>
          {ABOUT_VIDEO_URL ? (
            ABOUT_VIDEO_URL.includes('youtube.com/embed')
              ? <iframe src={ABOUT_VIDEO_URL} title="How WELL works" style={{width:'100%',height:'100%',border:'none'}} allowFullScreen/>
              : <video src={ABOUT_VIDEO_URL} controls style={{width:'100%',height:'100%'}}/>
          ) : (
            <div style={{textAlign:'center',color:'#666'}}>
              <div style={{fontSize:32,marginBottom:8}}>🎬</div>
              <div style={{fontSize:13}}>A walkthrough video goes here</div>
            </div>
          )}
        </div>
        <h2 style={{fontFamily:'Instrument Serif,serif',fontSize:24,marginBottom:10,color:'#1a1a1a'}}>How WELL works</h2>
        <p style={{fontSize:14,color:'#555',lineHeight:1.7,marginBottom:18}}>
          WELL is built around one idea: habits are earned, not assigned.
        </p>
        <div style={{display:'flex',flexDirection:'column',gap:16}}>
          {[
            {emoji:'🌱',title:'Start with a frequency',body:"Every habit begins by setting a weekly target — 3x a week, daily, whatever fits your life. No pressure to go all-in from day one."},
            {emoji:'📈',title:'Prove it consistently',body:'Research puts habit formation at 18–254 days, averaging around 66. Hit your target week after week and the habit graduates — it becomes established, tracked with your streak and your health score.'},
            {emoji:'↩️',title:'Slip without guilt',body:"Miss a week? The habit quietly goes back to building mode. Nothing resets your history, nothing punishes you — it's just honest about where things stand. Pick back up when you're ready."},
            {emoji:'🌟',title:'Established habits',body:'Once a habit is established it lives in your daily list as a simple checkbox. Consistency is the only thing that matters here — coins, streaks, and your avatar all reflect it.'},
          ].map(x=>(
            <div key={x.title} style={{display:'flex',gap:14,alignItems:'flex-start'}}>
              <div style={{fontSize:22,flexShrink:0}}>{x.emoji}</div>
              <div>
                <div style={{fontSize:14,fontWeight:600,color:'#2a2a2a',marginBottom:3}}>{x.title}</div>
                <div style={{fontSize:13,color:'#777',lineHeight:1.6}}>{x.body}</div>
              </div>
            </div>
          ))}
        </div>
        <p style={{fontSize:13,color:'#555',lineHeight:1.7,marginTop:18}}>
          Everything else — routines, nourish logging, your companion — builds on top of this foundation.
        </p>
      </div>

      <div style={{background:'white',border:'1.5px solid #e8e4de',borderRadius:20,padding:'20px 24px',marginBottom:20}}>
        <h2 style={{fontFamily:'Instrument Serif,serif',fontSize:20,marginBottom:14,color:'#1a1a1a'}}>🔒 Your Data & Privacy</h2>
        <p style={{fontSize:13,color:'#555',lineHeight:1.7,marginBottom:14}}>
          Your wellness data is yours. WELL is built to respect your privacy — we don't sell data, track you, or share your health information with anyone.
        </p>
        <p style={{fontSize:13,color:'#555',lineHeight:1.7,marginBottom:16}}>
          <strong>Your rights:</strong> you can see and edit your data in the app, ask for a full copy, or delete everything with Delete My Data below. Read the full <a href="/privacy" target="_blank" style={{color:'#8aad8a',fontWeight:600,textDecoration:'none'}}>Privacy Policy</a>.
        </p>
        <button onClick={async()=>{
            if(!window.confirm('Remove your answers about life circumstances (the optional consent part of the quiz)? Your plan stays, it just stops using them.')) return;
            const ok = await deletePlanAnswers(userId);
            toast(ok ? '🔒 Those answers are removed' : 'Could not remove them, try again');
          }}
          style={{width:'100%',padding:'10px 14px',marginBottom:14,borderRadius:12,border:'1.5px solid #e8e4de',background:'white',color:'#555',fontSize:13,fontWeight:600,cursor:'pointer',fontFamily:'DM Sans,sans-serif',textAlign:'left'}}>
          Withdraw consent: remove my life-circumstance answers
        </button>
        <div style={{background:'#f7f3ed',borderRadius:12,padding:12,fontSize:12,color:'#666',lineHeight:1.6}}>
          Built by Jess (MSc Biomedical Sciences & Public Health). Every habit is backed by peer-reviewed research.
        </div>
      </div>
    </div>
  );

  // Goals tab: pillar goals + the plan's baby steps (old Habits tab folded in)
  const stepsByPillar={};
  allHabits.forEach(h=>{ const pk=pillarForHabit(h)||'other'; (stepsByPillar[pk]=stepsByPillar[pk]||[]).push(h); });
  const stepCounts=Object.fromEntries(Object.entries(stepsByPillar).map(([k,v])=>[k,v.length]));
  const TabGoals=()=>(
    <TabPillarGoals userId={userId} manualStats={manualStats} toast={toast} onReward={rewardCoins}
      renderSteps={(pk)=>stepsByPillar[pk]?.length ? StepCardsGrid(stepsByPillar[pk]) : null}
      stepCounts={stepCounts}
      profile={{ style:quizStyle, chronotype }}
      toolbar={
        <div style={{display:'flex',gap:8,alignItems:'center',flexWrap:'wrap'}}>
          <button onClick={()=>setProgressOpen(true)} style={{padding:'8px 14px',background:'white',border:'1.5px solid #b5ceb5',borderRadius:99,cursor:'pointer',fontSize:12,fontWeight:600,color:'#3a6a3a',fontFamily:'DM Sans,sans-serif'}}>📊 My progress</button>
          {AddStepButton()}
          {EnergyChip()}
        </div>
      }
      footer={
        <div>
          {stepsByPillar.other?.length>0 && (
            <section style={{display:'flex',flexDirection:'column',gap:10,marginBottom:16}}>
              <div style={{fontSize:15,fontWeight:700}}>✨ Other baby steps</div>
              {StepCardsGrid(stepsByPillar.other)}
            </section>
          )}
          {RemovedSteps()}
          {StepsProgressBar()}
          <div style={{marginTop:24}}><TabBadHabits onAdd={()=>setBadHabitOpen(true)} onToast={toast}/></div>
          <div style={{marginTop:24}}><ProgressStats/></div>
        </div>
      }/>
  );

  const TabRoutines=()=>{
    const r=routine?ROUTINES[routine]:null;
    const step=r?.steps[rStep];
    const totalSecs=step?step.duration*60:0;
    const elapsed=totalSecs-rSecs;
    const prog=totalSecs>0?(elapsed/totalSecs)*100:0;
    return(
      <div style={{padding:'22px 26px',maxWidth:860}}>
        {!routine?(
          <>
            <div style={{fontFamily:'Instrument Serif,serif',fontSize:26,marginBottom:6,color:'#1a1a1a'}}>Your Routines</div>
            <p style={{fontSize:14,color:'#888',marginBottom:22,lineHeight:1.6}}>Guided step-by-step sessions with a built-in timer. Set your daily frequency target and track completions.</p>
            <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(260px,1fr))',gap:16}}>
              {Object.entries(ROUTINES).map(([k,r])=>{
                const todayCount=getTodayRoutineCount(k);
                const freq=getRoutineFreq(k);
                const pctDone=Math.min(100,Math.round((todayCount/freq)*100));
                const allDone=todayCount>=freq;
                return(
                  <div key={k} style={{background:'white',border:`1.5px solid ${allDone?'#8aad8a':'#e8e4de'}`,borderRadius:20,padding:22,transition:'all 0.2s',borderTop:`3px solid ${r.color}`}}>
                    <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-start',marginBottom:10}}>
                      <div style={{fontSize:28}}>{r.icon}</div>
                      {allDone&&<div style={{fontSize:11,fontWeight:700,color:'#5a7a5a',background:'#f3f8f3',border:'1px solid #b5ceb5',borderRadius:99,padding:'3px 10px'}}>✓ Done today</div>}
                    </div>
                    <div style={{fontFamily:'Syne,sans-serif',fontSize:15,fontWeight:700,marginBottom:4}}>{r.label}</div>
                    <div style={{fontSize:13,color:'#888',marginBottom:12}}>{r.steps.reduce((a,s)=>a+s.duration,0)} min · {r.steps.length} steps</div>
                    <div style={{marginBottom:12}}>
                      <div style={{fontSize:11,fontWeight:600,textTransform:'uppercase',letterSpacing:0.5,color:'#888',marginBottom:6}}>Daily target</div>
                      <div style={{display:'flex',gap:6,alignItems:'center'}}>
                        {[1,2,3].map(n=>(
                          <button key={n} onClick={()=>setRoutineFreq(k,n)}
                            style={{width:32,height:32,borderRadius:8,border:`1.5px solid ${freq===n?r.color:'#e8e4de'}`,background:freq===n?r.color+'22':'white',color:freq===n?r.color:'#888',fontSize:13,fontWeight:700,cursor:'pointer',transition:'all 0.2s'}}>
                            {n}x
                          </button>
                        ))}
                        <div style={{flex:1,marginLeft:4}}>
                          <div style={{display:'flex',justifyContent:'space-between',fontSize:11,color:'#888',marginBottom:3}}>
                            <span>Today</span><span style={{fontWeight:600,color:allDone?'#5a7a5a':'#888'}}>{todayCount}/{freq}</span>
                          </div>
                          <div style={{height:5,background:'#e8e4de',borderRadius:99,overflow:'hidden'}}>
                            <div style={{height:'100%',width:`${pctDone}%`,background:allDone?'#8aad8a':r.color,borderRadius:99,transition:'width 0.4s'}}/>
                          </div>
                        </div>
                      </div>
                    </div>
                    <div style={{display:'flex',flexDirection:'column',gap:4,marginBottom:14}}>
                      {r.steps.map((s,i)=>(
                        <div key={i} style={{display:'flex',alignItems:'center',gap:8,fontSize:12,color:'#555'}}>
                          <div style={{width:5,height:5,borderRadius:'50%',background:r.color,flexShrink:0}}/>{s.name} · {s.duration} min
                        </div>
                      ))}
                    </div>
                    <button onClick={()=>startRoutine(k)} style={{width:'100%',padding:10,background:r.color,color:'white',border:'none',borderRadius:10,fontSize:13,fontWeight:600,cursor:'pointer',fontFamily:'DM Sans,sans-serif'}}>
                      {todayCount>0?`Start again (${todayCount} done)`:`Start ${r.label} →`}
                    </button>
                  </div>
                );
              })}
            </div>
            {Object.keys(routineLog).length>0&&(
              <div style={{marginTop:24,background:'white',border:'1.5px solid #e8e4de',borderRadius:20,padding:20}}>
                <div style={{fontSize:10,fontWeight:600,textTransform:'uppercase',letterSpacing:'1.2px',color:'#888',marginBottom:14}}>Recent completions</div>
                <div style={{display:'flex',flexDirection:'column',gap:8}}>
                  {Object.entries(routineLog).sort((a,b)=>b[0].localeCompare(a[0])).slice(0,10).map(([k,v])=>{
                    const parts=k.split('_'); const dateStr=parts[parts.length-1]; const routineKey=parts.slice(0,-1).join('_'); const r=ROUTINES[routineKey];
                    if(!r) return null;
                    return(
                      <div key={k} style={{display:'flex',alignItems:'center',gap:12,padding:'10px 14px',background:'#f7f3ed',borderRadius:12,border:'1px solid #e8e4de'}}>
                        <span style={{fontSize:20}}>{r.icon}</span>
                        <div style={{flex:1}}><div style={{fontSize:13,fontWeight:500}}>{r.label}</div><div style={{fontSize:11,color:'#888'}}>{dateStr}</div></div>
                        <div style={{fontFamily:'Syne,sans-serif',fontSize:13,fontWeight:700,color:'#5a7a5a'}}>{v}x</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        ):(
          <div>
            <button onClick={()=>{setRoutine(null);clearInterval(rTimer.current);setRRunning(false);}}
              style={{background:'transparent',border:'none',cursor:'pointer',fontSize:13,color:'#888',marginBottom:20,display:'flex',alignItems:'center',gap:6,fontFamily:'DM Sans,sans-serif'}}>← Back to routines</button>
            <div style={{display:'grid',gridTemplateColumns:'1fr 280px',gap:20,alignItems:'start'}} className="routine-grid">
              <div style={{background:'#1a1a16',borderRadius:24,padding:32,textAlign:'center',color:'white'}}>
                <div style={{fontSize:11,color:'#444',textTransform:'uppercase',letterSpacing:'1.5px',marginBottom:6}}>{r.label}</div>
                <div style={{fontFamily:'Instrument Serif,serif',fontSize:20,color:'#e8e0d0',marginBottom:4}}>{step?.name}</div>
                <div style={{fontSize:11,color:'#555',marginBottom:22}}>Step {rStep+1} of {r.steps.length}</div>
                <div style={{fontFamily:'Syne,sans-serif',fontSize:68,fontWeight:700,letterSpacing:-3,color:'white',marginBottom:6}}>{fmt(rSecs)}</div>
                <div style={{height:5,background:'rgba(255,255,255,0.08)',borderRadius:99,marginBottom:24,overflow:'hidden'}}>
                  <div style={{height:'100%',width:`${prog}%`,background:r.color,borderRadius:99,transition:'width 1s linear'}}/>
                </div>
                <div style={{display:'flex',gap:10,justifyContent:'center'}}>
                  <button onClick={toggleTimer} style={{padding:'11px 26px',background:r.color,color:'white',border:'none',borderRadius:12,fontSize:14,fontWeight:600,cursor:'pointer',fontFamily:'DM Sans,sans-serif'}}>
                    {rRunning?'⏸ Pause':'▶ Start'}
                  </button>
                  <button onClick={skipStep} style={{padding:'11px 18px',background:'rgba(255,255,255,0.06)',color:'#888',border:'1px solid rgba(255,255,255,0.1)',borderRadius:12,fontSize:13,cursor:'pointer',fontFamily:'DM Sans,sans-serif'}}>Skip →</button>
                </div>
                <div style={{marginTop:20,fontSize:12,color:'#444'}}>
                  Completed today: <strong style={{color:'#7ac47a'}}>{getTodayRoutineCount(routine)}x</strong> / {getRoutineFreq(routine)}x target
                </div>
              </div>
              <div style={{background:'white',border:'1.5px solid #e8e4de',borderRadius:20,padding:20}}>
                <div style={{fontSize:10,fontWeight:600,textTransform:'uppercase',letterSpacing:'1.2px',color:'#888',marginBottom:14}}>Steps</div>
                <div style={{display:'flex',flexDirection:'column',gap:8}}>
                  {r.steps.map((s,i)=>(
                    <div key={i} onClick={()=>{clearInterval(rTimer.current);setRRunning(false);setRStep(i);setRSecs(r.steps[i].duration*60);}}
                      style={{display:'flex',alignItems:'center',gap:10,padding:'10px 12px',borderRadius:10,background:i===rStep?'#f3f8f3':'#f7f3ed',border:`1.5px solid ${i===rStep?'#8aad8a':'#e8e4de'}`,cursor:'pointer',transition:'all 0.2s'}}>
                      <div style={{width:24,height:24,borderRadius:'50%',background:i<rStep?'#8aad8a':i===rStep?r.color:'#e8e4de',display:'flex',alignItems:'center',justifyContent:'center',fontSize:11,color:i<=rStep?'white':'#888',fontWeight:700,flexShrink:0}}>
                        {i<rStep?'✓':i+1}
                      </div>
                      <div style={{flex:1}}><div style={{fontSize:13,fontWeight:500}}>{s.name}</div><div style={{fontSize:11,color:'#888'}}>{s.duration} min</div></div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  };

  // ── Planner: month grid + the selected day ──
  // Today / future → time-blocked day plan (calendar + WELL blocks + "Add to day").
  // Past → what you completed, with backlog editing.
  const TabPlanner=()=>{
    const today=new Date();
    const todayStr=localDateStr(today);
    const activeDay=selectedDay||todayStr;
    const startDate=new Date(today);
    startDate.setDate(today.getDate()-today.getDay()-14);
    const allDays=Array.from({length:35},(_,i)=>{
      const d=new Date(startDate); d.setDate(startDate.getDate()+i);
      const ds=localDateStr(d);
      return{n:['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][d.getDay()],num:d.getDate(),mo:d.toLocaleDateString('en-US',{month:'short'}),dateStr:ds,isToday:ds===todayStr,isPast:ds<todayStr,isSelected:ds===activeDay};
    });
    const isPastDay=activeDay<todayStr;
    const plannedCount=(ds)=>{ try{ return JSON.parse(localStorage.getItem('bloom_schedules')||'[]').filter(x=>x.date===ds).length; }catch{ return 0; } };

    function pickDay(ds){
      if(ds<todayStr) loadDayStats(ds);   // loads completions for past days
      else setSelectedDay(ds);
    }

    return(
      <div style={{padding:'22px 26px',maxWidth:1200}}>
        <div style={{display:'grid',gridTemplateColumns:'minmax(260px,0.8fr) minmax(0,1.5fr)',gap:20,alignItems:'start'}} className="planner-grid-layout">
          <div style={{background:'white',border:'1.5px solid #e8e4de',borderRadius:20,padding:18}}>
            <div style={{display:'grid',gridTemplateColumns:'repeat(7,1fr)',gap:5,marginBottom:8}}>
              {['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(d=>(
                <div key={d} style={{textAlign:'center',fontSize:10,fontWeight:600,color:'#888',textTransform:'uppercase',letterSpacing:0.5,padding:'6px 0'}}>{d}</div>
              ))}
            </div>
            <div style={{display:'grid',gridTemplateColumns:'repeat(7,1fr)',gap:5}}>
              {allDays.map((d,i)=>{
                const n=d.isPast?0:plannedCount(d.dateStr);
                return(
                  <div key={i} onClick={()=>pickDay(d.dateStr)}
                    style={{borderRadius:10,padding:'7px 2px',textAlign:'center',border:`1.5px solid ${d.isSelected?'#5a7a5a':d.isToday?'#8aad8a':'#e8e4de'}`,background:d.isSelected?'#1a2e1a':d.isToday?'#f3f8f3':'white',cursor:'pointer',opacity:d.isPast&&!d.isSelected?0.7:1,transition:'all 0.15s'}}>
                    <div style={{fontSize:9,color:d.isSelected?'#7ac47a':'#bbb',height:11}}>{d.num===1?d.mo:''}</div>
                    <div style={{fontWeight:600,fontSize:13,color:d.isSelected?'white':d.isToday?'#5a7a5a':'#2a2a2a'}}>{d.num}</div>
                    <div style={{height:8,display:'flex',justifyContent:'center',gap:2,marginTop:2}}>
                      {Array.from({length:Math.min(n,3)}).map((_,k)=>(<div key={k} style={{width:4,height:4,borderRadius:'50%',background:d.isSelected?'#7ac47a':'#8aad8a'}}/>))}
                    </div>
                  </div>
                );
              })}
            </div>
            <div style={{fontSize:11,color:'#aaa',marginTop:12,textAlign:'center'}}>Today or later → plan the day · earlier → review it</div>
          </div>

          {/* Right panel */}
          <div>
            {!isPastDay && (
              <DayPlanner
                variant="planner"
                userId={userId}
                date={activeDay}
                habits={allHabits}
                routines={routineList}
                chronotype={chronotype}
              />
            )}

            {isPastDay && dayStatsLoading && (
              <div style={{background:'white',border:'1.5px solid #e8e4de',borderRadius:20,padding:24,textAlign:'center'}}>
                <div style={{fontSize:24,marginBottom:8}}>⏳</div>
                <div style={{fontSize:13,color:'#888'}}>Loading stats...</div>
              </div>
            )}

            {isPastDay && !dayStatsLoading && dayStats && dayStats.date===activeDay && (
              <div style={{display:'flex',flexDirection:'column',gap:12}}>
                <div style={{background:'#1a2e1a',borderRadius:20,padding:20,color:'white'}}>
                  <div style={{fontSize:11,color:'#4a6a4a',textTransform:'uppercase',letterSpacing:1,marginBottom:4}}>
                    {new Date(activeDay+'T12:00:00').toLocaleDateString('en-US',{weekday:'long'})}
                  </div>
                  <div style={{fontFamily:'Instrument Serif,serif',fontSize:22,color:'white',marginBottom:12}}>
                    {new Date(activeDay+'T12:00:00').toLocaleDateString('en-US',{month:'long',day:'numeric'})}
                  </div>
                  <div style={{display:'grid',gridTemplateColumns:'repeat(3,1fr)',gap:10}}>
                    {[
                      {v:dayStats.completed.length,l:'Habits done',c:'#7ac47a'},
                      {v:`+${dayStats.totalCoins}`,l:'Coins earned',c:'#d4af6a'},
                      {v:`+${dayStats.totalGE}`,l:'GE generated',c:'#4ecb71'}
                    ].map(st=>(
                      <div key={st.l} style={{textAlign:'center',background:'rgba(255,255,255,0.06)',borderRadius:10,padding:'10px 6px'}}>
                        <div style={{fontFamily:'Syne,sans-serif',fontSize:18,fontWeight:700,color:st.c}}>{st.v}</div>
                        <div style={{fontSize:10,color:'#4a6a4a',marginTop:3}}>{st.l}</div>
                      </div>
                    ))}
                  </div>
                </div>

                <div style={{background:'white',border:'1.5px solid #e8e4de',borderRadius:20,padding:18}}>
                  <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:12}}>
                    <div style={{fontSize:10,fontWeight:600,textTransform:'uppercase',letterSpacing:'1.2px',color:'#888'}}>
                      Habits completed ({dayStats.completed.length})
                    </div>
                    <button onClick={()=>openBacklog(activeDay)}
                      style={{fontSize:10,fontWeight:600,color:'#5a7a5a',background:'#f3f8f3',border:'1px solid #b5ceb5',borderRadius:99,padding:'4px 10px',cursor:'pointer',fontFamily:'DM Sans,sans-serif'}}>
                      ✏️ Edit
                    </button>
                  </div>

                  {dayStats.completed.length===0?(
                    <div style={{textAlign:'center',padding:'12px 0'}}>
                      <div style={{fontSize:13,color:'#bbb',marginBottom:8}}>No habits recorded</div>
                      <button onClick={()=>openBacklog(activeDay)} style={{fontSize:12,color:'#5a7a5a',background:'#f3f8f3',border:'1px solid #b5ceb5',borderRadius:99,padding:'6px 14px',cursor:'pointer',fontFamily:'DM Sans,sans-serif',fontWeight:600}}>
                        📅 Fill in backlog
                      </button>
                    </div>
                  ):(
                    <div style={{display:'flex',flexDirection:'column',gap:7}}>
                      {dayStats.completed.map(h=>(
                        <div key={h.key} style={{display:'flex',alignItems:'center',gap:10,padding:'8px 10px',background:'#f3f8f3',borderRadius:10,border:'1px solid #b5ceb5'}}>
                          <span style={{fontSize:18}}>{h.emoji}</span>
                          <span style={{flex:1,fontSize:13,fontWeight:500}}>{h.name}</span>
                          <span style={{fontSize:11,color:'#d4af6a',fontWeight:600}}>+{h.coins} 🪙</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {isPastDay && !dayStatsLoading && (!dayStats || dayStats.date!==activeDay) && (
              <div style={{background:'white',border:'1.5px solid #e8e4de',borderRadius:20,padding:24,textAlign:'center'}}>
                <button onClick={()=>loadDayStats(activeDay)} style={{fontSize:12,color:'#5a7a5a',background:'#f3f8f3',border:'1px solid #b5ceb5',borderRadius:99,padding:'8px 16px',cursor:'pointer',fontFamily:'DM Sans,sans-serif',fontWeight:600}}>
                  Show this day
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  const TabPlanet=()=>(
    <div style={{padding:'22px 26px',maxWidth:760}}>
      <div style={{background:'linear-gradient(135deg,#1a2e1a,#1c3620)',borderRadius:24,padding:28,color:'white',marginBottom:18}}>
        <div style={{display:'flex',alignItems:'center',gap:18,marginBottom:18}}>
          <div style={{width:64,height:64,borderRadius:'50%',background:'radial-gradient(circle at 35% 35%,#7ae88a,#2d7a3a)',boxShadow:'0 0 28px rgba(78,203,113,0.4)',flexShrink:0}}/>
          <div><div style={{fontFamily:'Syne,sans-serif',fontSize:34,fontWeight:700,color:'#4ecb71'}}>{ge} GE</div><div style={{fontSize:13,color:'#3a5a3a'}}>Total Green Energy</div></div>
        </div>
        <div style={{display:'grid',gridTemplateColumns:'repeat(3,1fr)',gap:12}}>
          {[{l:'GE you’ve pledged',v:planetStats?.mine??'…'},{l:'Cohort pledged this month',v:planetStats?.cohortMonth??'…'},{l:'Causes',v:PLANET_CAUSES.length}].map(s=>(
            <div key={s.l} style={{background:'rgba(255,255,255,0.05)',borderRadius:12,padding:'13px 10px',textAlign:'center'}}>
              <div style={{fontFamily:'Syne,sans-serif',fontSize:22,fontWeight:700,color:'#4ecb71'}}>{s.v}</div>
              <div style={{fontSize:11,color:'#3a5a3a',marginTop:4}}>{s.l}</div>
            </div>
          ))}
        </div>
      </div>
      <div style={{background:'white',border:'1.5px solid #e8e4de',borderRadius:20,padding:20,marginBottom:14}}>
        <div style={{fontSize:10,fontWeight:600,textTransform:'uppercase',letterSpacing:'1.2px',color:'#888',marginBottom:8}}>Pledge your Green Energy</div>
        <p style={{fontSize:12.5,color:'#666',lineHeight:1.6,margin:'0 0 14px'}}>{PLEDGE_NOTE}</p>
        <div style={{display:'flex',flexDirection:'column',gap:10}}>
          {PLANET_CAUSES.map(c=>(
            <div key={c.name} onClick={()=>donateGE(c.name,100)} style={{display:'flex',justifyContent:'space-between',alignItems:'center',padding:'13px 16px',border:'1.5px solid #e8e4de',borderRadius:14,cursor:'pointer',transition:'all 0.2s'}}
              onMouseOver={e=>e.currentTarget.style.borderColor='#4ecb71'} onMouseOut={e=>e.currentTarget.style.borderColor='#e8e4de'}>
              <div><div style={{fontSize:14,fontWeight:500}}>{c.emoji} {c.name}</div><div style={{fontSize:11,color:'#888',marginTop:2}}>Tap to pledge 100 GE{planetStats?.byCause?.[c.name] ? ` · cohort: ${planetStats.byCause[c.name]} GE this month` : ''}</div></div>
              <span style={{fontSize:12,fontWeight:600,color:'#38a855'}}>Pledge</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  // Community → Cohort Pulse: anonymous six-pillar counts + weekly challenge,
  // then J Bea's posts (members reply). Replaces the empty leaderboard.
  const TabCommunity=()=>{
    const ps=pillarStatus();
    const mine=ps.filter(p=>p.met).map(p=>p.key);
    return(
    <div style={{padding:'22px 26px',maxWidth:900}}>
      <div style={{display:'grid',gridTemplateColumns:'1fr 270px',gap:18,alignItems:'start'}} className="community-grid">
        <div style={{display:'flex',flexDirection:'column',gap:16}}>
          <CohortPulse userId={userId} myPillars={mine} isAdmin={isAdmin} onOpenAdmin={()=>setTab('admin')}/>
          <CommunityFeed/>
        </div>
        <div style={{display:'flex',flexDirection:'column',gap:14}}>
          <div style={{background:'white',border:'1.5px solid #e8e4de',borderRadius:20,padding:18}}>
            <div style={{fontSize:10,fontWeight:600,textTransform:'uppercase',letterSpacing:'1.2px',color:'#888',marginBottom:14}}>You today</div>
            <div style={{display:'flex',alignItems:'center',gap:10,padding:'10px 12px',borderRadius:12,background:'#f3f8f3',border:'1px solid #b5ceb5',marginBottom:12}}>
              <AvatarCircle size={34} emoji={avEmoji||'🧑‍🌿'} url={buildAvatarUrl({ name, avatarSkin, avatarHair, avatarHairColor, avatarEyes, avatarBg, avatarAccessory, health, isRestDayToday })}/>
              <div style={{flex:1}}><div style={{fontSize:12,fontWeight:600}}>{name}</div><div style={{fontSize:10,color:'#888'}}>Lv.{level} · {arch.icon} {arch.name}</div></div>
            </div>
            <div style={{display:'grid',gridTemplateColumns:'repeat(6,1fr)',gap:4,marginBottom:6}}>
              {ps.map(p=>(
                <button key={p.key} onClick={p.open} title={p.label} style={{height:30,borderRadius:9,border:`1.5px solid ${p.met?'#8aad8a':'#e0dbd2'}`,background:p.met?'#eef6ee':'white',cursor:'pointer',fontSize:14,padding:0,opacity:p.met?1:0.7}}>{p.icon}</button>
              ))}
            </div>
            <div style={{fontSize:12,color:'#555'}}>{mine.length}/6 pillars covered</div>
          </div>
        </div>
      </div>
    </div>
    );
  };

  const TabSettings=()=>{
    const [settingsSubTab, setSettingsSubTab] = useState('profile');
    const setUser = useStore(s=>s.setUser);
    const SKIN_OPTIONS = [{v:'eeb4a4',l:'Light'},{v:'e5a07e',l:'Light Brown'},{v:'d78774',l:'Brown'},{v:'b16a5b',l:'Medium'},{v:'92594b',l:'Deep Brown'},{v:'623d36',l:'Deep'}];
    const HAIR_OPTIONS = [{v:'long',l:'Long'},{v:'extraLong',l:'Extra Long'},{v:'bobCut',l:'Bob'},{v:'bobBangs',l:'Bob Bangs'},{v:'curly',l:'Curly'},{v:'curlyBun',l:'Curly Bun'},{v:'pigtails',l:'Pigtails'},{v:'straightBun',l:'Straight Bun'},{v:'shortCombover',l:'Short'},{v:'buzzcut',l:'Buzzcut'},{v:'fade',l:'Fade'},{v:'bald',l:'Bald'}];
    const HAIR_COLORS  = [{v:'362c47',l:'Black'},{v:'6c4545',l:'Dark Brown'},{v:'e15c66',l:'Auburn'},{v:'f27d65',l:'Red'},{v:'f29c65',l:'Blonde'},{v:'dee1f5',l:'Silver'}];
    // Eyewear only — expressive eyes are system-owned (driven by health/mood)
    const EYE_OPTIONS  = [{v:'open',l:'None'},{v:'glasses',l:'Glasses'},{v:'sunglasses',l:'Sunnies'}];
    // Mouth is system-owned — not shown to user
    const BG_OPTIONS   = [{v:'b6e3f4',l:'Sky Blue'},{v:'c0aede',l:'Lavender'},{v:'d1f4d0',l:'Mint'},{v:'ffd5dc',l:'Rose'},{v:'ffdfba',l:'Peach'},{v:'f0ece6',l:'Cream'}];
    const BODY_OPTIONS = [{v:'rounded',l:'Rounded'},{v:'squared',l:'Squared'},{v:'small',l:'Small'},{v:'checkered',l:'Patterned'}];

    const baseEyes = (avatarEyes==='glasses'||avatarEyes==='sunglasses') ? avatarEyes : 'open';
    const { mouth:moodMouth, eyes:moodEyes } = getMoodExpression(health, baseEyes, { isRestDay: isRestDayToday });
    const p2 = new URLSearchParams();
    p2.set('seed', name||'wellness'); p2.set('skinColor', avatarSkin);
    p2.set('hair', avatarHair); p2.set('hairColor', avatarHairColor);
    p2.set('eyes', moodEyes); p2.set('mouth', moodMouth);
    p2.set('backgroundColor', avatarBg); p2.set('body', avatarAccessory||'rounded');
    p2.set('facialHairProbability','0');
    const dicebearUrl = `https://api.dicebear.com/9.x/personas/svg?${p2.toString()}`;

    function OptionRow({ label, options, current, field }) {
      return (
        <div style={{marginBottom:16}}>
          <div style={{fontSize:11,fontWeight:600,textTransform:'uppercase',letterSpacing:0.5,color:'#888',marginBottom:8}}>{label}</div>
          <div style={{display:'flex',flexWrap:'wrap',gap:6}}>
            {options.map(o=>(
              <button key={String(o.v)} onClick={()=>setUser({[field]:o.v})}
                style={{padding:'6px 12px',borderRadius:99,border:`1.5px solid ${current===o.v?'#8aad8a':'#e8e4de'}`,background:current===o.v?'#f3f8f3':'white',color:current===o.v?'#5a7a5a':'#888',fontSize:12,fontWeight:current===o.v?600:400,cursor:'pointer',fontFamily:'DM Sans,sans-serif',transition:'all 0.15s'}}>
                {o.l}
              </button>
            ))}
          </div>
        </div>
      );
    }

    const settingsTabs = [
      {key:'profile', label:'Profile'},
      {key:'about',   label:'About'},
      ...(isAdmin ? [{key:'analytics', label:'Analytics 📊'}] : []),
    ];

    return(
      <div style={{padding:'22px 26px',maxWidth:680}}>
        <PlanSettings access={access} isAdmin={isAdmin} onChanged={loadAccess} onUpgrade={openUpgrade}/>
        {/* Settings sub-tabs */}
        <div style={{display:'flex',gap:6,marginBottom:20,flexWrap:'wrap'}}>
          {settingsTabs.map(t=>(
            <button key={t.key} onClick={()=>setSettingsSubTab(t.key)}
              style={{padding:'7px 16px',borderRadius:99,border:`1.5px solid ${settingsSubTab===t.key?'#8aad8a':'#e8e4de'}`,background:settingsSubTab===t.key?'#f3f8f3':'white',color:settingsSubTab===t.key?'#3a6a3a':'#888',cursor:'pointer',fontFamily:'DM Sans,sans-serif',fontSize:13,fontWeight:600,transition:'all 0.2s'}}>
              {t.label}
            </button>
          ))}
        </div>

        {/* Analytics sub-tab */}
        {settingsSubTab==='analytics' && isAdmin && <QuizAnalytics/>}

        {/* About sub-tab */}
        {settingsSubTab==='about' && TabAbout()}

        {/* Profile sub-tab */}
        {settingsSubTab==='profile' && <>
        <div style={{background:'white',border:'1.5px solid #e8e4de',borderRadius:24,padding:26,display:'flex',gap:18,alignItems:'center',marginBottom:16,flexWrap:'wrap'}}>
          <div style={{width:64,height:64,borderRadius:'50%',background:'linear-gradient(135deg,#c8ddc8,#a8c4a8)',overflow:'hidden',border:'3px solid rgba(255,255,255,0.7)',flexShrink:0}}>
            <object type="image/svg+xml" data={dicebearUrl} style={{width:'100%',height:'100%',pointerEvents:'none'}}><span>🧑‍🌿</span></object>
          </div>
          <div style={{flex:1}}>
            <div style={{fontFamily:'Instrument Serif,serif',fontSize:22,color:'#1a1a1a',marginBottom:6}}>{name}</div>
            <div style={{display:'inline-flex',alignItems:'center',gap:6,background:'#f3f8f3',border:'1px solid #b5ceb5',borderRadius:99,padding:'4px 12px',fontSize:12,color:'#5a7a5a',fontWeight:500}}>{arch.icon} {arch.name}</div>
          </div>
          <div style={{display:'flex',gap:20}}>
            {[{v:done.length,l:'today'},{v:coins.toLocaleString(),l:'coins'},{v:`Lv.${level}`,l:'level'}].map(s=>(
              <div key={s.l} style={{textAlign:'center'}}>
                <div style={{fontFamily:'Syne,sans-serif',fontSize:20,fontWeight:700,color:'#1a1a1a'}}>{s.v}</div>
                <div style={{fontSize:11,color:'#888',marginTop:2}}>{s.l}</div>
              </div>
            ))}
          </div>
        </div>

        <div style={{background:'white',border:'1.5px solid #e8e4de',borderRadius:20,padding:20,marginBottom:16}}>
          <div style={{fontSize:10,fontWeight:600,textTransform:'uppercase',letterSpacing:'1.2px',color:'#888',marginBottom:4}}>Customise Your Avatar</div>
          <div style={{fontSize:11,color:'#aaa',marginBottom:16}}>Expression is driven by your health — the happier you are, the happier your avatar!</div>
          <div style={{display:'flex',gap:20,alignItems:'flex-start',flexWrap:'wrap'}}>
            <div style={{width:120,height:120,borderRadius:'50%',background:'linear-gradient(135deg,#c8ddc8,#a8c4a8)',overflow:'hidden',border:'3px solid #b5ceb5',flexShrink:0,alignSelf:'center'}}>
              <object type="image/svg+xml" data={dicebearUrl} style={{width:'100%',height:'100%',pointerEvents:'none'}}><span style={{fontSize:40}}>🧑‍🌿</span></object>
            </div>
            <div style={{flex:1,minWidth:240}}>
              <OptionRow label="Skin Tone" options={SKIN_OPTIONS} current={avatarSkin} field="avatarSkin"/>
              <OptionRow label="Hair Style" options={HAIR_OPTIONS} current={avatarHair} field="avatarHair"/>
              <OptionRow label="Hair Colour" options={HAIR_COLORS} current={avatarHairColor} field="avatarHairColor"/>
              <OptionRow label="Eyewear" options={EYE_OPTIONS} current={avatarEyes} field="avatarEyes"/>
              <OptionRow label="Body Shape" options={BODY_OPTIONS} current={avatarAccessory||'rounded'} field="avatarAccessory"/>
              <OptionRow label="Background" options={BG_OPTIONS} current={avatarBg} field="avatarBg"/>
            </div>
          </div>
        </div>

        <div style={{background:'linear-gradient(135deg,#1a2e1a,#2a3a2a)',borderRadius:20,padding:20,color:'white',marginBottom:16}}>
          <div style={{fontSize:10,fontWeight:600,textTransform:'uppercase',letterSpacing:'1.2px',color:'#3a5a3a',marginBottom:14}}>Program Progress</div>
          <div style={{display:'grid',gridTemplateColumns:'repeat(4,1fr)',gap:10}}>
            {[{n:'Week 1',s:'Foundation'},{n:'Week 2',s:'Build'},{n:'Week 3',s:'Optimise'},{n:'Week 4',s:'Integrate'}].map((w,i)=>(
              <div key={i} style={{background:i+1===week?'rgba(78,203,113,0.1)':i+1<week?'rgba(122,158,126,0.1)':'rgba(255,255,255,0.04)',border:`1px solid ${i+1===week?'rgba(78,203,113,0.3)':i+1<week?'rgba(122,158,126,0.25)':'rgba(255,255,255,0.08)'}`,borderRadius:10,padding:12,textAlign:'center'}}>
                <div style={{fontSize:10,color:'#3a5a3a',textTransform:'uppercase',letterSpacing:1,marginBottom:3}}>{w.n}</div>
                <div style={{fontSize:12,color:'#8aba8a',marginBottom:6}}>{w.s}</div>
                <div style={{fontSize:16}}>{i+1<week?'✅':i+1===week?'🌱':'🔒'}</div>
              </div>
            ))}
          </div>
        </div>

        <div style={{background:'white',border:'1.5px solid #e8e4de',borderRadius:20,padding:20,marginBottom:16}}>
          <div style={{fontSize:10,fontWeight:600,textTransform:'uppercase',letterSpacing:'1.2px',color:'#888',marginBottom:14}}>Your Program</div>
          {[
            {l:'Wellness Archetype',v:`${arch.icon} ${arch.name}`},
            {l:'Lifestyle Level',v:lvMap[lvl]||'Building'},
            {l:'Chronotype',v:chronotype?chronotype.charAt(0).toUpperCase()+chronotype.slice(1):'Bear'},
            {l:'Program',v:'Wellness Guide'},
            {l:'Access',v:'Founding Beta · Lifetime'},
          ].map(r=>(
            <div key={r.l} style={{display:'flex',justifyContent:'space-between',alignItems:'center',padding:'10px 0',borderBottom:'1px solid #f0ece6'}}>
              <span style={{fontSize:13,color:'#555'}}>{r.l}</span>
              <span style={{fontSize:13,color:'#1a1a1a',fontWeight:500}}>{r.v}</span>
            </div>
          ))}
        </div>

        <NotifButton/>

        <div style={{background:'#f7f3ed',border:'1.5px solid #e8e4de',borderRadius:20,padding:20,textAlign:'center'}}>
          <div style={{fontSize:22,marginBottom:10}}>⚙️</div>
          <div style={{fontSize:14,fontWeight:500,color:'#2a2a2a',marginBottom:6}}>More settings coming soon</div>
          <div style={{fontSize:13,color:'#888',lineHeight:1.6,marginBottom:14}}>Notification preferences, device sync, and account management are on the roadmap. Your feedback shapes what gets built first.</div>
          <a href="https://instagram.com/byjbea" target="_blank" rel="noreferrer"
            style={{display:'inline-flex',alignItems:'center',gap:6,background:'#1a2e1a',color:'white',padding:'10px 20px',borderRadius:99,fontSize:13,fontWeight:600,textDecoration:'none'}}>
            DM @byjbea with requests →
          </a>
        </div>

        {isAdmin && <NotionSyncCard toast={toast} />}

        <div style={{background:'white',border:'1.5px solid #e8e4de',borderRadius:20,padding:20,marginBottom:16}}>
          <div style={{fontSize:10,fontWeight:600,textTransform:'uppercase',letterSpacing:'1.2px',color:'#888',marginBottom:8}}>🌱 Start fresh</div>
          <p style={{fontSize:13,color:'#555',lineHeight:1.6,marginBottom:12}}>
            New season, new you? Reset your habits and goals and begin again. Everything you&apos;ve logged stays.
          </p>
          <button onClick={()=>setFreshOpen(true)}
            style={{width:'100%',padding:'10px 16px',background:'#f3f8f3',border:'1.5px solid #b5ceb5',borderRadius:10,fontSize:13,fontWeight:600,color:'#3a6a3a',cursor:'pointer',fontFamily:'DM Sans,sans-serif'}}>
            Start fresh…
          </button>
        </div>

        <div style={{background:'#fff5f5',border:'1.5px solid #e8c8c8',borderRadius:20,padding:20,marginBottom:16}}>
          <div style={{fontSize:10,fontWeight:600,textTransform:'uppercase',letterSpacing:'1.2px',color:'#c85a5a',marginBottom:8}}>🔒 Privacy & Data</div>
          <p style={{fontSize:13,color:'#555',lineHeight:1.6,marginBottom:12}}>
            Your data is always yours. Read our <a href="/privacy" target="_blank" style={{color:'#8aad8a',fontWeight:600,textDecoration:'none'}}>Privacy Policy</a> and GDPR rights.
          </p>
          <button onClick={()=>{ 
            const userId = useStore.getState().userId;
            if(!userId) { toast('Error: User ID not found'); return; }
            if(window.confirm('⚠️ Delete all your data?\n\nThis includes:\n• All habit logs\n• Nutrition data\n• Profile & avatar\n• Community posts\n\nThis action CANNOT be undone.')) {
              if(window.confirm('Last chance! Click OK to permanently delete everything.')) {
                authFetch('/api/gdpr/delete-user', {
                  method:'POST',
                  headers:{'Content-Type':'application/json'},
                  body:JSON.stringify({userId})
                }).then(r=>r.json()).then(async data=>{
                  if(data.success) {
                    toast('✅ Your data has been deleted.');
                    await signOutEverywhere();
                    setTimeout(()=>{
                      localStorage.removeItem('bloom-storage'); 
                      localStorage.removeItem('bloom-daily-stats'); 
                      localStorage.removeItem('bloom-routine-log'); 
                      localStorage.removeItem('bloom-routine-freqs'); 
                      ['bloom-connection-log','bloom-reflections','bloom-daily-stats-log','bloom-nourish','bloom-nourish-foods','bloom-saved-meals','bloom-reflection-schedule','bloom-last-reflection-week','bloom-access-cache','bloom-preview-tier','bloom-blank-slate','bloom-removed-habits','well-quiz'].forEach(k=>{ try{ localStorage.removeItem(k); }catch{} });
                      window.location.href='/';
                    },1000);
                  } else {
                    toast('❌ Deletion failed: '+data.error);
                  }
                }).catch(e=>{toast('❌ Error: '+e.message);});
              }
            }
          }}
            style={{width:'100%',padding:'10px 16px',background:'#fff5f5',border:'1.5px solid #e8c8c8',borderRadius:10,fontSize:12,fontWeight:600,color:'#c85a5a',cursor:'pointer',fontFamily:'DM Sans,sans-serif',transition:'all 0.2s'}}
            onMouseOver={e=>{e.currentTarget.style.background='#f5e8e8';e.currentTarget.style.borderColor='#d8b8b8';}}
            onMouseOut={e=>{e.currentTarget.style.background='#fff5f5';e.currentTarget.style.borderColor='#e8c8c8';}}>
            Delete All My Data
          </button>
        </div>

        <button onClick={async ()=>{ if(window.confirm('Are you sure you want to sign out?')){ await signOutEverywhere(); localStorage.removeItem('bloom-storage'); localStorage.removeItem('bloom-daily-stats'); localStorage.removeItem('bloom-routine-log'); localStorage.removeItem('bloom-routine-freqs'); window.location.reload(); } }}
          style={{width:'100%',marginTop:0,padding:'13px',background:'transparent',border:'1.5px solid #e8e4de',borderRadius:12,fontSize:13,fontWeight:600,color:'#888',cursor:'pointer',fontFamily:'DM Sans,sans-serif',transition:'all 0.2s'}}
          onMouseOver={e=>{e.currentTarget.style.borderColor='#e07070';e.currentTarget.style.color='#e07070';}}
          onMouseOut={e=>{e.currentTarget.style.borderColor='#e8e4de';e.currentTarget.style.color='#888';}}>
          Sign out
        </button>
        </>}
      </div>
    );
  };

  const ShopModal=()=>(
    <div onClick={()=>setShopOpen(false)} style={{position:'fixed',inset:0,background:'rgba(0,0,0,0.5)',display:'flex',alignItems:'center',justifyContent:'center',zIndex:200}}>
      <div onClick={e=>e.stopPropagation()} style={{background:'white',borderRadius:24,padding:26,width:580,maxWidth:'95vw',maxHeight:'84vh',overflowY:'auto'}}>
        <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:18}}>
          <h2 style={{fontFamily:'Instrument Serif,serif',fontSize:22}}>Companion Shop 🛍</h2>
          <button onClick={()=>setShopOpen(false)} style={{width:30,height:30,borderRadius:'50%',border:'1.5px solid #e8e4de',background:'transparent',cursor:'pointer',fontSize:15}}>✕</button>
        </div>
        <div style={{background:'#f7f3ed',borderRadius:12,padding:'10px 14px',marginBottom:18,display:'flex',gap:18,fontSize:13}}>
          <span>🪙 <strong>{coins.toLocaleString()}</strong></span><span>⚡ <strong>{ge}</strong> GE</span>
        </div>

        {/* Scenery */}
        <div style={{fontSize:10,fontWeight:600,textTransform:'uppercase',letterSpacing:'1.2px',color:'#888',marginBottom:10}}>Scenery 🎨</div>
        <div style={{display:'grid',gridTemplateColumns:'repeat(3,1fr)',gap:10,marginBottom:22}}>
          {SCENES.map(scene=>{
            const owned = ownedScenes.includes(scene.key) || scene.cost===0;
            const active = (avatarScene===scene.key) || (!avatarScene && scene.key==='default');
            return(
              <div key={scene.key} onClick={()=>buyScene(scene)}
                style={{border:`1.5px solid ${active?'#8aad8a':owned?'#b5ceb5':'#e8e4de'}`,borderRadius:13,padding:'10px 8px',textAlign:'center',cursor:'pointer',transition:'all 0.2s'}}>
                <div style={{width:'100%',height:32,borderRadius:8,background:scene.gradient,marginBottom:7}}/>
                <div style={{fontSize:11,fontWeight:500,marginBottom:4}}>{scene.name}</div>
                <div style={{fontSize:11,fontWeight:600,color:active?'#5a7a5a':owned?'#8aad8a':'#d4af6a'}}>
                  {active?'✓ Active':owned?'Tap to use':scene.cost===0?'Free':`🪙 ${scene.cost}`}
                </div>
              </div>
            );
          })}
        </div>

        {/* Accessories — coin */}
        <div style={{fontSize:10,fontWeight:600,textTransform:'uppercase',letterSpacing:'1.2px',color:'#888',marginBottom:10}}>Accessories 🪄</div>
        <div style={{display:'grid',gridTemplateColumns:'repeat(4,1fr)',gap:10,marginBottom:18}}>
          {SHOP_ITEMS.filter(i=>i.cost>0).map(item=>{
            const owned=inventory.some(iv=>iv.item_key===item.key);
            return(
              <div key={item.key} onClick={()=>!owned&&buyItem(item)}
                style={{border:`1.5px solid ${owned?'#8aad8a':'#e8e4de'}`,background:owned?'#f3f8f3':'white',borderRadius:13,padding:'12px 8px',textAlign:'center',cursor:owned?'default':'pointer',transition:'all 0.2s'}}>
                <div style={{fontSize:28,marginBottom:7}}>{item.icon}</div>
                <div style={{fontSize:11,fontWeight:500,marginBottom:4}}>{item.name}</div>
                <div style={{fontSize:11,color:owned?'#8aad8a':'#d4af6a',fontWeight:600}}>{owned?'✓ Owned':`🪙 ${item.cost}`}</div>
              </div>
            );
          })}
        </div>

        {/* Green Rewards — GE */}
        <div style={{fontSize:10,fontWeight:600,textTransform:'uppercase',letterSpacing:'1.2px',color:'#888',marginBottom:10}}>Green Rewards ⚡</div>
        <div style={{display:'grid',gridTemplateColumns:'repeat(3,1fr)',gap:10,marginBottom:18}}>
          {SHOP_ITEMS.filter(i=>i.ge>0).map(item=>{
            const owned=inventory.some(iv=>iv.item_key===item.key);
            return(
              <div key={item.key} onClick={()=>!owned&&buyItem(item)}
                style={{border:`1.5px solid ${owned?'#8aad8a':'#e8e4de'}`,background:owned?'#f3f8f3':'white',borderRadius:13,padding:'12px 8px',textAlign:'center',cursor:owned?'default':'pointer',transition:'all 0.2s'}}>
                <div style={{fontSize:28,marginBottom:7}}>{item.icon}</div>
                <div style={{fontSize:11,fontWeight:500,marginBottom:4}}>{item.name}</div>
                <div style={{fontSize:11,color:owned?'#8aad8a':'#38a855',fontWeight:600}}>{owned?'✓ Owned':`⚡ ${item.ge} GE`}</div>
              </div>
            );
          })}
        </div>

        {/* Inventory */}
        {inventory.length>0&&(
          <>
            <div style={{fontSize:10,fontWeight:600,textTransform:'uppercase',letterSpacing:'1.2px',color:'#888',marginBottom:10}}>Your Accessories</div>
            <div style={{display:'grid',gridTemplateColumns:'repeat(4,1fr)',gap:10}}>
              {inventory.map(item=>{
                const si=SHOP_ITEMS.find(s=>s.key===item.item_key);
                return(
                  <div key={item.id} onClick={()=>equipItem(item)}
                    style={{border:`1.5px solid ${item.equipped?'#d4af6a':'#e8e4de'}`,background:item.equipped?'#fdf8ed':'white',borderRadius:13,padding:'12px 8px',textAlign:'center',cursor:'pointer',transition:'all 0.2s'}}>
                    <div style={{fontSize:26,marginBottom:5}}>{si?.icon||'✨'}</div>
                    <div style={{fontSize:11,fontWeight:500}}>{item.item_name}</div>
                    <div style={{fontSize:10,color:item.equipped?'#d4af6a':'#888',marginTop:3}}>{item.equipped?'✓ Equipped':'Tap to equip'}</div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );

  const DonateModal=()=>(
    <div onClick={()=>setDonateOpen(false)} style={{position:'fixed',inset:0,background:'rgba(0,0,0,0.5)',display:'flex',alignItems:'center',justifyContent:'center',zIndex:200}}>
      <div onClick={e=>e.stopPropagation()} style={{background:'white',borderRadius:24,padding:26,width:460,maxWidth:'95vw'}}>
        <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:16}}>
          <h2 style={{fontFamily:'Instrument Serif,serif',fontSize:22}}>Pledge GE 🌍</h2>
          <button onClick={()=>setDonateOpen(false)} style={{width:30,height:30,borderRadius:'50%',border:'1.5px solid #e8e4de',background:'transparent',cursor:'pointer',fontSize:15}}>✕</button>
        </div>
        <div style={{background:'#f0fdf4',borderRadius:12,padding:'10px 14px',marginBottom:10,border:'1px solid #4ecb71',fontSize:14}}>⚡ <strong>{ge}</strong> GE available</div>
        <p style={{fontSize:12,color:'#666',lineHeight:1.6,margin:'0 0 14px'}}>{PLEDGE_NOTE}</p>
        <div style={{display:'flex',flexDirection:'column',gap:10}}>
          {PLANET_CAUSES.map(c=>c.name).map(o=>(
            <div key={o} onClick={()=>donateGE(o,100)} style={{border:'1.5px solid #e8e4de',borderRadius:13,padding:'13px 16px',cursor:'pointer',display:'flex',justifyContent:'space-between',alignItems:'center',transition:'all 0.2s'}}
              onMouseOver={e=>e.currentTarget.style.borderColor='#4ecb71'} onMouseOut={e=>e.currentTarget.style.borderColor='#e8e4de'}>
              <div><div style={{fontSize:14,fontWeight:500}}>{PLANET_CAUSES.find(c=>c.name===o)?.emoji} {o}</div><div style={{fontSize:11,color:'#888',marginTop:2}}>Pledge 100 GE</div></div>
              <span style={{fontSize:22}}>🌍</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  const titles={
    dashboard:{t:`Good morning, ${name} ✨`,s:`Week ${week} · Day ${day}`},
    goals:{t:'Goals 🎯',s:'Your goals and their baby steps, under each pillar'},
    habits:{t:'Goals 🎯',s:'Your goals and their baby steps, under each pillar'},

    routines:{t:routine?`${ROUTINES[routine]?.label} ${ROUTINES[routine]?.icon}`:'Routines ⏱',s:routine?`Step ${rStep+1} of ${ROUTINES[routine]?.steps.length}`:'Guided step-by-step sessions'},
    planner:{t:'Planner 📅',s:'Plan your days around your calendar'},
    planet:{t:'Planet 🌍',s:`${ge} GE generated`},
    community:{t:'Cohort Pulse 🌱',s:'How the cohort is doing on the six pillars today'},
    settings:{t:'Profile & Settings ⚙️',s:`${lvMap[lvl]||'Building'}`},
    badhabits:{t:'Quit Habits 🚫',s:"Track what you're reducing · slips cost health · awareness is the first step"},
    science:{t:'Habit Science 🔬',s:'The research behind every habit in your program'},
    nourish:{t:'Nourish 🥗',s:'Track what you ate today — real-life amounts, zero guilt'},
    companion:{t:'Your Companion 🌸',s:'Tend to your companion · feed · decorate'},
    courses:{t:'Courses & Coaching 📚',s:'Living Well · 1:1 sessions · what\'s coming'},
    roadmap:{t:'Roadmap 🗺️',s:"Vote for features · suggest ideas · see what's coming"},
    admin:{t:'Admin 🛠️',s:'Challenges, courses, habit science and blurbs'},
  };
  const cur=titles[tab]||titles.dashboard;

  // Horizontal sub-tabs shown when inside the Habits or More group.
  const SubNav=()=>{
    const g=groupOf(tab);
    if(!g) return null;
    let items=GROUPS[g].filter(it=>(!it.feature || canUse(it.feature, userId)) && (!it.adminOnly || isAdmin));
    return(
      <div style={{display:'flex',gap:6,overflowX:'auto',padding:'12px 26px 0'}}>
        {items.map(it=>(
          <button key={it.key} onClick={()=>setTab(it.key)}
            style={{flexShrink:0,display:'flex',alignItems:'center',gap:6,padding:'8px 14px',borderRadius:99,border:`1.5px solid ${tab===it.key?'#8aad8a':'#e8e4de'}`,background:tab===it.key?'#f0f7f0':'white',color:tab===it.key?'#3a6a3a':'#888',cursor:'pointer',fontFamily:'DM Sans,sans-serif',fontSize:13,fontWeight:600,transition:'all 0.2s'}}>
            <span>{it.icon}</span>{it.label}
            {isFree && !FREE_TABS.includes(it.key) && <span style={{fontSize:10,opacity:0.6}}>🔒</span>}
            {it.feature && isBetaFor(it.feature, userId) && <span title="Only you (admin) can see this" style={{fontSize:9,fontWeight:700,color:'#9a6810',background:'#fdf3dc',borderRadius:99,padding:'1px 6px',marginLeft:2}}>BETA</span>}
          </button>
        ))}
      </div>
    );
  };

  return(
    <div style={{display:'flex',minHeight:'100vh',background:'#f7f3ed',overflowX:'hidden'}}>
      {Sidebar()}
      <div style={{marginLeft:sidebarOpen?220:0,flex:1,minWidth:0,transition:'margin-left 0.25s ease'}}>
        {TopBar({ title:cur.t, sub:cur.s })}
        {SubNav()}
        <div style={{overflowX:'hidden'}}>
          {isLocked(access, tab) ? <LockedTab tab={tab} onUpgrade={openUpgrade} onHome={()=>setTab('dashboard')}/> : <>
          {tab==='dashboard'  && TabDashboard()}
          {(tab==='goals' || tab==='habits') && TabGoals()}
          {tab==='companion'  && <TabCompanion key={companionView} userId={userId} toast={toast} initialView={companionView} onCustomise={()=>setTab('settings')} onNavigate={(t)=>setTab(t)} onHealthDetails={()=>setHealthInfoOpen(true)}/>}

          {tab==='science'    && <TabHabitReview habits={habits} customHabits={customHabits}/>}
          {tab==='nourish'    && <TabNourish userId={userId} coins={coins} setStats={setStats} toast={toast}/>}
          {tab==='routines'   && <TabRoutinesEnhanced routineLog={routineLog} setRoutineLog={setRoutineLog} routineFreqs={routineFreqs} setRoutineFreqs={setRoutineFreqs} coins={coins} userId={userId} toast={toast} allHabits={allHabits} autoStart={autoRoutine} onAutoStartHandled={()=>setAutoRoutine(null)}
            onPillarProgress={(p,amt,step)=>{ bumpPillar(p,amt,step); toast(`${{movement:'🏃',mindfulness:'🧘',water:'💧',connection:'🤝'}[p]||'✓'} ${step?.name||'Step'} counted toward ${p==='water'?'hydration':p}`); }}/>}
          {tab==='planner' && canSchedule && TabPlanner()}
          {tab==='planet'     && TabPlanet()}
          {tab==='community'  && TabCommunity()}
          {tab==='settings'   && <TabSettings/>}
          {tab==='courses' && canUse('programs', userId) && <TabCourses userId={userId} toast={toast}/>}
          {tab==='roadmap'    && <TabRoadmap onFeedback={()=>setFeedbackOpen(true)}/>}
          {tab==='admin' && isAdmin && <AdminPanel toast={toast}/>}
          </>}

        </div>
      </div>
      <FreshStartModal open={freshOpen} onClose={()=>setFreshOpen(false)} onConfirm={doFreshStart} onRetake={()=>{ setFreshOpen(false); setRetakeOpen(true); }}/>
      {retakeOpen && <RetakeQuiz userId={userId} onClose={()=>setRetakeOpen(false)} onSaved={(label)=>{ setRetakeOpen(false); setResultLabel(label); toast('🌱 Your plan is updated'); load(); }}/>}
      <UpgradeModal open={upgradeOpen} onClose={()=>setUpgradeOpen(false)} access={access}/>
      {backlogOpen && (
        <div onClick={()=>setBacklogOpen(false)} style={{position:'fixed',inset:0,background:'rgba(0,0,0,0.5)',display:'flex',alignItems:'center',justifyContent:'center',zIndex:200}}>
          <div onClick={e=>e.stopPropagation()} style={{background:'white',borderRadius:24,padding:26,width:520,maxWidth:'95vw',maxHeight:'85vh',overflowY:'auto'}}>
            <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:16}}>
              <div>
                <h2 style={{fontFamily:'Instrument Serif,serif',fontSize:22,marginBottom:2}}>
                  {backlogDate && new Date(backlogDate+'T12:00:00').toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric'})}
                </h2>
                {backlogDate && backlogDate !== new Date().toISOString().split('T')[0] && (
                  <div style={{fontSize:11,color:'#c4880a'}}>🕐 Backlog mode — no coins awarded for past entries</div>
                )}
              </div>
              <button onClick={()=>setBacklogOpen(false)} style={{width:30,height:30,borderRadius:'50%',border:'1.5px solid #e8e4de',background:'transparent',cursor:'pointer',fontSize:15}}>✕</button>
            </div>
            {backlogLoading ? (
              <div style={{textAlign:'center',padding:'30px 0',color:'#888'}}>⏳ Loading...</div>
            ) : (
              <>
                {/* ── Regular habits ── */}
                <div style={{fontSize:10,fontWeight:600,textTransform:'uppercase',letterSpacing:'1px',color:'#888',marginBottom:8}}>Habits</div>
                <div style={{display:'flex',flexDirection:'column',gap:8,marginBottom:20}}>
                  {allHabits.map(h=>{
                    const isDone = backlogCompletions.includes(h.key);
                    const isToday = backlogDate === new Date().toISOString().split('T')[0];
                    return(
                      <div key={h.key} onClick={()=>toggleBacklogHabit(h,backlogDate)}
                        style={{display:'flex',alignItems:'center',gap:12,padding:'11px 14px',borderRadius:13,border:`1.5px solid ${isDone?'#8aad8a':'#e8e4de'}`,background:isDone?'#f3f8f3':'white',cursor:'pointer',transition:'all 0.15s'}}>
                        <div style={{width:22,height:22,borderRadius:'50%',border:`2px solid ${isDone?'#8aad8a':'#e8e4de'}`,background:isDone?'#8aad8a':'white',display:'flex',alignItems:'center',justifyContent:'center',fontSize:11,color:'white',flexShrink:0,fontWeight:700}}>{isDone?'✓':''}</div>
                        <span style={{fontSize:20,flexShrink:0}}>{h.emoji}</span>
                        <div style={{flex:1}}>
                          <div style={{fontSize:13,fontWeight:500}}>{h.name}</div>
                          <div style={{fontSize:10,color:'#aaa'}}>
                            {isToday
                              ? <span style={{color:'#d4af6a',fontWeight:600}}>+{h.coins} 🪙</span>
                              : <span style={{color:'#bbb'}}>no coins (backlog)</span>}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* ── Bad habits ── */}
                {badHabits.length > 0 && (
                  <>
                    <div style={{fontSize:10,fontWeight:600,textTransform:'uppercase',letterSpacing:'1px',color:'#888',marginBottom:8}}>
                      Habits to stop
                      <span style={{marginLeft:6,fontSize:9,color:'#c4880a',fontWeight:400,textTransform:'none'}}>no health penalty for backlog entries</span>
                    </div>
                    <div style={{display:'flex',flexDirection:'column',gap:8}}>
                      {badHabits.map(h=>{
                        const entry = backlogBadLogs[h.key];
                        const isLogged = entry !== undefined;
                        const failed = entry?.failed === true;
                        return(
                          <div key={h.key} style={{padding:'12px 14px',borderRadius:13,border:`1.5px solid ${failed?'#e07070':isLogged?'#8aad8a':'#e8e4de'}`,background:failed?'#fdf5f5':isLogged?'#f3f8f3':'white'}}>
                            <div style={{display:'flex',alignItems:'center',gap:10,marginBottom:10}}>
                              <span style={{fontSize:20}}>{h.emoji}</span>
                              <div style={{flex:1}}>
                                <div style={{fontSize:13,fontWeight:500}}>{h.name}</div>
                                <div style={{fontSize:10,color:'#aaa'}}>−{h.healthPenalty} ❤️ if {h.type==='binary'?'done':`> ${h.threshold} ${h.unit}`} · <span style={{color:'#c4880a'}}>not applied for backlog</span></div>
                              </div>
                            </div>
                            {h.type==='binary' ? (
                              <div style={{display:'flex',gap:6}}>
                                <button onClick={()=>toggleBacklogBadHabit(h,false,backlogDate)}
                                  style={{flex:1,padding:'8px',borderRadius:10,border:`1.5px solid ${entry?.did_it===false?'#8aad8a':'#e8e4de'}`,background:entry?.did_it===false?'#f3f8f3':'white',color:entry?.did_it===false?'#5a7a5a':'#888',fontSize:12,fontWeight:600,cursor:'pointer',fontFamily:'DM Sans,sans-serif'}}>
                                  ✓ Didn't
                                </button>
                                <button onClick={()=>toggleBacklogBadHabit(h,true,backlogDate)}
                                  style={{flex:1,padding:'8px',borderRadius:10,border:`1.5px solid ${entry?.did_it===true?'#e07070':'#e8e4de'}`,background:entry?.did_it===true?'#fdf1ec':'white',color:entry?.did_it===true?'#a05030':'#888',fontSize:12,fontWeight:600,cursor:'pointer',fontFamily:'DM Sans,sans-serif'}}>
                                  ⚠️ Did
                                </button>
                              </div>
                            ) : (
                              <div style={{display:'flex',gap:6,alignItems:'center'}}>
                                <input type="number" min="0" step="0.5"
                                  defaultValue={entry?.amount ?? ''}
                                  placeholder="0"
                                  onBlur={e=>{ if(e.target.value!=='') toggleBacklogBadHabit(h,e.target.value,backlogDate); }}
                                  onKeyDown={e=>{ if(e.key==='Enter'&&e.target.value!=='') toggleBacklogBadHabit(h,e.target.value,backlogDate); }}
                                  style={{flex:1,padding:'7px 10px',border:'1.5px solid #e8e4de',borderRadius:10,fontSize:13,fontFamily:'DM Sans,sans-serif',outline:'none',textAlign:'center'}}/>
                                <span style={{fontSize:11,color:'#888',minWidth:40}}>{h.unit}</span>
                                {isLogged&&<span style={{fontSize:11,color:failed?'#a05030':'#5a7a5a'}}>logged: {entry.amount}</span>}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}
              </>
            )}
          </div>
        </div>
      )}
      {badHabitOpen  && <BadHabitModal onClose={()=>setBadHabitOpen(false)}/>}
      {sleepLogOpen  && (
        <SleepLogModal
          existingEntry={sleepEditEntry}
          onClose={()=>{ setSleepLogOpen(false); setSleepEditEntry(null); }}
          onSaved={async()=>{
            try {
              const today = new Date().toISOString().split('T')[0];
              const { data: rows } = await supabase.from('sleep_logs').select('*').eq('user_id',userId).gte('logged_at',today).order('logged_at',{ascending:false}).limit(1);
              if(rows?.[0]){
                setTodaySleep(rows[0]);
                // Award sleep health reward (+2 if >=6h, matching old stepper)
                const durationH = rows[0].duration_minutes / 60;
                await saveStats({ ...manualStats, sleep: durationH });
              }
              const ws = getWeekStartStr();
              const { data: week } = await supabase.from('sleep_logs').select('bedtime,wake_time,quality_score,logged_at').eq('user_id',userId).gte('logged_at',ws).order('logged_at',{ascending:true});
              if(week) setWeekSleepEntries(week);
            } catch {}
            toast('😴 Sleep logged!');
          }}
        />
      )}
      {weeklyReflOpen && (
        <WeeklyReflectionModal
          key={`${reflWeek}-${reflScheduleSetup}`}
          showScheduleSetup={reflScheduleSetup}
          weekStartOverride={reflWeek}
          manualStats={manualStats}
          onScheduleSet={()=>{ try { setReflSchedule(JSON.parse(localStorage.getItem('bloom-reflection-schedule') || 'null')); } catch {} }}
          onClose={()=>{
            // auto-prompt closed without saving → don't nag again until tomorrow
            try {
              if (reflAuto && reflWeek && localStorage.getItem('bloom-last-reflection-week') !== reflWeek)
                localStorage.setItem('bloom-reflection-snoozed', `${reflWeek}|${localDateStr()}`);
            } catch {}
            setWeeklyReflOpen(false); setReflScheduleSetup(false); setReflAuto(false);
          }}
          onSaved={(ok)=>toast(ok===false ? '✨ Reflection saved on this device (cloud sync failed — see notes)' : '✨ Reflection saved — great work this week!')}
        />
      )}
      {shopOpen      && ShopModal()}
      {donateOpen    && DonateModal()}
      {reflOpen      && <ReflModal week={week} refl={refl} setRefl={setRefl} submitRefl={submitRefl}/>}
      {customHabitOpen && <CustomHabitModal onClose={()=>setCustomHabitOpen(false)}/>}
      {progressOpen && (
        <WeeklyReflectionModal
          mode="view"
          manualStats={manualStats}
          onClose={()=>setProgressOpen(false)}
          onSaved={(ok)=>toast(ok===false ? '✨ Reflection saved on this device (cloud sync failed)' : '✨ Reflection saved')}
        />
      )}
      {planPillar && <PlanPillarModal pillar={planPillar} onClose={()=>setPlanPillar(null)} onPlanned={(msg)=>{ toast(msg); setPlanTick(n=>n+1); }}/>}{howFor && <PillarHowSheet planSteps={allHabits.filter(h=>pillarForHabit(h)===howFor.key)} pillar={howFor} userId={userId} onClose={()=>setHowFor(null)} onContinue={()=>{ const next=howFor.then; setHowFor(null); next?.(); }}/>}
      {connectionOpen && <ConnectionLogModal onClose={()=>setConnectionOpen(false)} onChange={onConnectionsChanged}/>}
      {statsLogOpen  && <StatsLogModal manualStats={manualStats} saveStats={saveStats} setStatsLogOpen={setStatsLogOpen} focusKey={typeof statsLogOpen==='string' ? statsLogOpen : null}/>}
      {healthInfoOpen && (()=>{
        const todayKey = new Date().toISOString().split('T')[0];
        const defs = [
          {key:'water',       label:'Water',       goal:2.5, goalText:'2.5 L',  reward:STAT_GOALS.water.reward,       fmt:v=>`${trimNum(v)} L`},
          {key:'mindfulness', label:'Mindfulness', goal:10,  goalText:'10 min', reward:STAT_GOALS.mindfulness.reward, fmt:v=>`${trimNum(v)} min`},
          {key:'movement',    label:'Movement',    goal:15,  goalText:'15 min', reward:STAT_GOALS.movement.reward,    fmt:v=>`${trimNum(v)} min`},
          {key:'sleep',       label:'Sleep',       goal:6,   goalText:'6 h',    reward:0,                             fmt:v=>`${Math.floor(v)} h ${Math.round((v%1)*60)} min`},
          {key:'connection',  label:'Connection',  goal:1,   goalText:'1 moment', reward:STAT_GOALS.connection.reward,  fmt:v=>`${v} moment${Number(v)===1?'':'s'}`},
        ];
        const pillars = defs.map(d=>{
          const v = Number(manualStats[d.key]||0);
          return { key:d.key, label:d.label, valueText:d.fmt(v), goalText:d.goalText, reward:d.reward,
                   met:PILLAR_THRESHOLDS[d.key].hit(v), remaining:Math.max(0,d.goal-v), progress:(v/d.goal)*100 };
        });
        const badSlips = (badHabits||[]).filter(h=>badHabitLogsToday?.[h.key]?.failed).map(h=>({ name:`${h.emoji||''} ${h.name}`.trim(), penalty:h.healthPenalty||0 }));
        const remainingHabitNames = allHabits.filter(h=>!done.includes(h.key)).map(h=>h.label||h.name).filter(Boolean);
        return (
          <HealthBreakdownModal
            health={health}
            cap={corePillarsCap(manualStats)}
            pillars={pillars}
            habitsDone={doneCount}
            habitsTotal={allHabits.length}
            remainingHabitNames={remainingHabitNames}
            badSlips={badSlips}
            overnightApplied={lastDecayDate===todayKey && !isRestDayToday}
            isRestDay={isRestDayToday}
            onClose={()=>setHealthInfoOpen(false)}
            onLogStats={()=>setStatsLogOpen(true)}
            onLogSleep={()=>setSleepLogOpen(true)}
            onLogConnection={()=>{ setHealthInfoOpen(false); setConnectionOpen(true); }}
            onGoNourish={()=>setTab('nourish')}
            onGoHabits={()=>setTab('goals')}
          />
        );
      })()}
      {feedbackOpen  && <FeedbackModal onClose={()=>setFeedbackOpen(false)}/>}
      {streakHistoryOpen && <StreakHistoryModal habit={streakHistoryHabit} streakData={streaks[streakHistoryHabit?.key]} onClose={()=>setStreakHistoryOpen(false)}/>}
      {sustainUnlockOpen && <SustainUnlockModal onClose={()=>setSustainUnlockOpen(false)}/>}
      {habitIntroOpen && <HabitIntroModal onClose={async()=>{
        setHabitIntroOpen(false);
        if(userId){
          try{ await supabase.from('users').update({seen_habit_intro:true}).eq('id',userId); }
          catch(e){ console.warn('seen_habit_intro column not found - run the migration to persist this'); }
        }
      }}/>}
      <EnergyModeModal habits={baseHabits} archetypeKey={archetypeKey}/>
      {modeEditorOpen && <ModeEditor habits={baseHabits} archetypeKey={archetypeKey} onClose={()=>setModeEditorOpen(false)}/>}
      <div id="bloom-toast" className="toast" style={{position:'fixed',bottom:24,left:'50%',transform:'translateX(-50%) translateY(20px)',background:'#1a1a16',color:'white',padding:'12px 20px',borderRadius:99,fontSize:13,fontWeight:500,opacity:0,transition:'all 0.3s',zIndex:300,whiteSpace:'nowrap',pointerEvents:'none'}}/>
      <style>{`
        @keyframes breathe{0%,100%{transform:scale(1)}50%{transform:scale(1.035)}}
        @keyframes pulseGe{0%,100%{box-shadow:0 0 20px rgba(78,203,113,0.35)}50%{box-shadow:0 0 36px rgba(78,203,113,0.5)}}
        @keyframes heartFloat{0%{transform:translateY(0) scale(0.5);opacity:0}20%{opacity:1;transform:scale(1.2)}100%{transform:translateY(-80px) scale(0.8);opacity:0}}
        .toast.show{opacity:1!important;transform:translateX(-50%) translateY(0)!important;}
        *{min-width:0;}
        .habits-scroll>*{flex:0 0 240px;scroll-snap-align:start;}
        .habits-scroll::-webkit-scrollbar{height:6px}.habits-scroll::-webkit-scrollbar-thumb{background:#e0dbd2;border-radius:99px}
        body{padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom);}
        @supports(padding-top:env(safe-area-inset-top)){.topbar-safe{padding-top:calc(13px + env(safe-area-inset-top))!important;}}
        @media(max-width:1100px){.dash-main-grid{grid-template-columns:1fr!important}.stats-row{grid-template-columns:repeat(3,1fr)!important}.routine-grid{grid-template-columns:1fr!important}.community-grid{grid-template-columns:1fr!important}.planner-grid-layout{grid-template-columns:1fr!important}}
        @media(max-width:600px){.dash-main-grid{grid-template-columns:1fr!important}.stats-row{grid-template-columns:repeat(2,1fr)!important}#bloom-toast{white-space:normal!important;text-align:center;max-width:80vw}}
      `}</style>
    </div>
  );
}
