export type HeaderType = {
  text: string;
  color: string;
};

export type BulletsType = {
  list: string[];
};

export type ActionType = {
  title: string;
  screen: string;
  target: string;
};

export type SecondaryActionType = ActionType & {
  heading: string;
};
