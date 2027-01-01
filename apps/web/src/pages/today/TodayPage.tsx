import { useState } from 'react';
import { useData } from '../../app/data.tsx';
import { FirstRun } from './FirstRun.tsx';
import { Hero } from './Hero.tsx';
import { PairGame } from './PairGame.tsx';
import { School } from './School.tsx';
import { SeaFloor } from './SeaFloor.tsx';
import { StudyCalendar } from './StudyCalendar.tsx';
import { TopicStrengths } from './TopicStrengths.tsx';
import { WeekAhead } from './WeekAhead.tsx';
import './today.css';

/** Cuộn xuống là lặn xuống: mặt nước, đàn mực, rồi tới đáy cát. */
export function TodayPage() {
  const { words } = useData();
  // Giữ màn làm quen tới khi người dùng tự rời đi, dù vừa lưu xong từ đầu tiên.
  const [firstRun] = useState(words.length === 0);
  if (firstRun) return <FirstRun />;
  return (
    <>
      <Hero />
      <div className="deep">
        <School />
        <PairGame />
        <StudyCalendar />
        <WeekAhead />
        <TopicStrengths />
      </div>
      <SeaFloor />
    </>
  );
}
