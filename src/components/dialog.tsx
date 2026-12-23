import { useEffect, useRef } from 'react';
import { create } from 'zustand';

type Choice<T extends string> = { value: T; label: string; kind?: 'primary' | 'danger' };

type Question = {
  title: string;
  body?: string;
  details?: string[];
  choices: Choice<string>[];
  resolve: (value: string | null) => void;
};

const useQuestion = create<{ question: Question | null }>()(() => ({ question: null }));

/** Shows a modal question. Resolves to the chosen value, or null when the user cancels. */
export function ask<T extends string>(
  question: Omit<Question, 'resolve' | 'choices'> & { choices: Choice<T>[] },
): Promise<T | null> {
  useQuestion.getState().question?.resolve(null);
  return new Promise((resolve) => {
    useQuestion.setState({
      question: { ...question, resolve: resolve as (value: string | null) => void },
    });
  });
}

export const tell = (title: string, details: string[] = [], body?: string) =>
  ask({ title, details, body, choices: [] });

export function DialogHost() {
  const question = useQuestion((s) => s.question);
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (question) ref.current?.showModal();
  }, [question]);

  if (!question) return null;
  const answer = (value: string | null) => {
    ref.current?.close();
    useQuestion.setState({ question: null });
    question.resolve(value);
  };

  return (
    <dialog
      ref={ref}
      aria-labelledby="dialog-title"
      className="m-auto w-[26rem] max-w-[calc(100vw-2rem)] rounded-xl border border-line bg-surface p-5 text-ink backdrop:bg-black/40"
      onCancel={(e) => {
        e.preventDefault();
        answer(null);
      }}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <h2 id="dialog-title" className="text-base font-semibold wrap-anywhere">
        {question.title}
      </h2>
      {question.body && <p className="mt-2 text-ink-soft">{question.body}</p>}
      {question.details && question.details.length > 0 && (
        <ul className="mt-3 max-h-48 list-disc space-y-1 overflow-y-auto pl-5 text-[13px] wrap-anywhere">
          {question.details.map((d) => (
            <li key={d}>{d}</li>
          ))}
        </ul>
      )}
      <div className="mt-5 flex flex-wrap justify-end gap-2">
        <button type="button" className="btn" onClick={() => answer(null)}>
          {question.choices.length > 0 ? 'Cancel' : 'Close'}
        </button>
        {question.choices.map((c) => (
          <button
            key={c.value}
            type="button"
            className={`btn ${c.kind === 'primary' ? 'btn-primary' : ''} ${c.kind === 'danger' ? 'btn-danger' : ''}`}
            onClick={() => answer(c.value)}
          >
            {c.label}
          </button>
        ))}
      </div>
    </dialog>
  );
}
