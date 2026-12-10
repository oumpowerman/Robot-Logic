import React from 'react';
import type {
  CodeBlock,
  Direction,
  RobotCosmetics,
  StageDefinition,
} from '../../types/game.ts';
import { GameBoard } from './GameBoard.tsx';
import { BlockWorkspace } from './BlockWorkspace.tsx';

interface PlayScreenViewProps {
  stage: StageDefinition;
  robotRow: number;
  robotCol: number;
  robotDir: Direction;
  robotConfig: RobotCosmetics;
  collectedCrystals: string[];
  switchesPressed: string[];
  doorsOpened: boolean;
  unlockedQuizGates: string[];
  statusEvent?: string;
  liveMessage: string;
  program: CodeBlock[];
  fn1Program: CodeBlock[];
  isRunning: boolean;
  activeBlockId: string | null;
  isTeacher?: boolean;
  isAdFree?: boolean;
  onChangeProgram: (program: CodeBlock[]) => void;
  onChangeFn1Program: (program: CodeBlock[]) => void;
  onLoadTeacherSolution?: () => void;
  onRun: () => void;
  onReset: () => void;
}

export const PlayScreenView: React.FC<PlayScreenViewProps> = ({
  stage,
  robotRow,
  robotCol,
  robotDir,
  robotConfig,
  collectedCrystals,
  switchesPressed,
  doorsOpened,
  unlockedQuizGates,
  statusEvent,
  liveMessage,
  program,
  fn1Program,
  isRunning,
  activeBlockId,
  isTeacher,
  isAdFree,
  onChangeProgram,
  onChangeFn1Program,
  onLoadTeacherSolution,
  onRun,
  onReset,
}) => {
  return (
    <div className="h-full w-full max-w-[1440px] mx-auto overflow-hidden">
      {/* 
        Layout Modes:
        1. Mobile Portrait (< md and portrait): Fixed 40:60 Split View with zero page scroll
        2. Mobile Landscape (landscape and h < 550px): Side-by-Side 50:50 Dual Pane
        3. Tablet & Desktop (md:grid-cols-12): 7-col Board : 5-col Workspace
      */}
      <div className="play-screen-split-container h-full w-full flex flex-col md:grid md:grid-cols-12 gap-2 sm:gap-3 lg:gap-4 items-stretch overflow-hidden">
        {/* Top 40% in Mobile Portrait / Left 7-Cols in Desktop / Left 50% in Mobile Landscape */}
        <div className="play-screen-board-pane h-[40%] min-h-[160px] max-h-[44%] md:h-full md:max-h-none md:col-span-7 flex flex-col min-h-0 shrink-0">
          <GameBoard
            stage={stage}
            robotRow={robotRow}
            robotCol={robotCol}
            robotDir={robotDir}
            robotConfig={robotConfig}
            collectedCrystals={collectedCrystals}
            switchesPressed={switchesPressed}
            doorsOpened={doorsOpened}
            unlockedQuizGates={unlockedQuizGates}
            statusEvent={statusEvent}
            liveMessage={liveMessage}
            onRun={onRun}
            onReset={onReset}
            isRunning={isRunning}
          />
        </div>

        {/* Bottom 60% in Mobile Portrait / Right 5-Cols in Desktop / Right 50% in Mobile Landscape */}
        <div className="play-screen-workspace-pane flex-1 min-h-0 md:h-full md:col-span-5 flex flex-col overflow-hidden">
          <BlockWorkspace
            stageNumber={stage.stageNumber}
            isDaily={stage.isDaily}
            isTeacher={isTeacher}
            isAdFree={isAdFree}
            allowedBlocks={stage.allowedBlocks}
            program={program}
            fn1Program={fn1Program}
            maxBlocks={stage.maxBlocks}
            parBlocks={stage.parBlocks}
            isRunning={isRunning}
            activeBlockId={activeBlockId}
            hintText={stage.hint}
            onChangeProgram={onChangeProgram}
            onChangeFn1Program={onChangeFn1Program}
            onLoadTeacherSolution={onLoadTeacherSolution}
            onRun={onRun}
            onReset={onReset}
          />
        </div>
      </div>
    </div>
  );
};
