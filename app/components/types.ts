export interface Ingredient {
  name: string;
  quantity: string;
}

export interface Step {
  task: string;
  time: string | number; // e.g. "5 minutes" or 0
}

export interface Recipe {
  dish: string;
  ingredients: Ingredient[];
  steps: Step[];
}

export type ConversationPhase =
  | 'wake'
  | 'init'
  | 'askName'
  | 'greet'
  | 'askDish'
  | 'fetching'
  | 'ingredients'
  | 'steps';

export interface TimerControls {
  pause: () => void;
  resume: () => void;
  reset: () => void;
}
