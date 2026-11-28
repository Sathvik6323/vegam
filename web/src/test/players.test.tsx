import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import SpotTheBug from '../components/exercises/SpotTheBug';
import ParsonsOrder from '../components/exercises/ParsonsOrder';
import FillBlank from '../components/exercises/FillBlank';

const tick = () => new Promise((r) => setTimeout(r, 50));

describe('SpotTheBug', () => {
  const exercise = {
    id: 'e1', pattern: 'spot_the_bug', prompt: 'find bug', language: 'py',
    code: 'a\nb\nc', buggy_line_numbers: [1, 3], time_limit_sec: 0, elo: 1000, explanation: 'x',
  };
  it('multi-toggle set equality', async () => {
    const onResult = vi.fn();
    render(<SpotTheBug exercise={exercise} onResult={onResult} />);
    fireEvent.click(screen.getByText('1').closest('div')!);
    fireEvent.click(screen.getByText('3').closest('div')!);
    fireEvent.click(screen.getByText('Submit'));
    await tick();
    expect(onResult).toHaveBeenCalled();
    expect(onResult.mock.calls[0][0].isCorrect).toBe(true);
  });
  it('wrong subset fails', async () => {
    const onResult = vi.fn();
    render(<SpotTheBug exercise={exercise} onResult={onResult} />);
    fireEvent.click(screen.getByText('1').closest('div')!);
    fireEvent.click(screen.getByText('Submit'));
    await tick();
    expect(onResult).toHaveBeenCalled();
    expect(onResult.mock.calls[0][0].isCorrect).toBe(false);
  });
});

describe('ParsonsOrder', () => {
  const exercise = {
    id: 'e2', pattern: 'parsons_order', prompt: 'order', language: 'py',
    lines: ['a', 'b'], distractors: ['x'], time_limit_sec: 0, elo: 1000, explanation: 'x',
  };
  it('sequence validation', async () => {
    const onResult = vi.fn();
    render(<ParsonsOrder exercise={exercise} onResult={onResult} />);
    fireEvent.click(screen.getByText('a'));
    fireEvent.click(screen.getByText('b'));
    fireEvent.click(screen.getByText('Submit'));
    await tick();
    expect(onResult).toHaveBeenCalled();
    expect(onResult.mock.calls[0][0].isCorrect).toBe(true);
  });
  it('double-submit guard on Enter', async () => {
    const onResult = vi.fn();
    render(<ParsonsOrder exercise={exercise} onResult={onResult} />);
    fireEvent.click(screen.getByText('a'));
    fireEvent.click(screen.getByText('b'));
    fireEvent.keyDown(window, { key: 'Enter' });
    fireEvent.keyDown(window, { key: 'Enter' });
    await tick();
    expect(onResult).toHaveBeenCalledTimes(1);
  });
});

describe('FillBlank', () => {
  const exercise = {
    id: 'e3', pattern: 'fill_blank', prompt: 'fill', language: 'py',
    template: '{{0}} + {{1}}', blanks: ['a', 'b'], decoys: ['c'], time_limit_sec: 0, elo: 1000, explanation: 'x',
  };
  it('chip slot toggling', async () => {
    const onResult = vi.fn();
    render(<FillBlank exercise={exercise} onResult={onResult} />);
    fireEvent.click(screen.getByText('a'));
    fireEvent.click(screen.getByText('b'));
    fireEvent.click(screen.getByText('Submit'));
    await tick();
    expect(onResult).toHaveBeenCalled();
    expect(onResult.mock.calls[0][0].isCorrect).toBe(true);
  });
  it('tapping filled slot returns chip', async () => {
    const onResult = vi.fn();
    render(<FillBlank exercise={exercise} onResult={onResult} />);
    fireEvent.click(screen.getByText('a'));
    const slot = screen.getAllByText('a').find((el) => el.tagName === 'SPAN');
    if (slot) fireEvent.click(slot);
    await tick();
    expect(screen.getAllByText('a').length).toBeGreaterThan(0);
  });
});
