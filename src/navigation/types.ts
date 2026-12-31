export type AuthStackParamList = {
  SignIn: undefined;
  Terms: undefined;
  OTPVerification: {phone: string; termsAccepted: boolean};
};

export type BottomTabParamList = {
  Home: undefined;
  Jobs: undefined;
  IDCard: undefined;
  Course: undefined;
  Profile: undefined;
};

export type AppStackParamList = {
  SignUp: undefined;
  MainTabs: {screen: keyof BottomTabParamList} | undefined;
  BankAccount: undefined;
  Earnings: undefined;
  Insurance: undefined;
  ReferEarn: undefined;
  About: undefined;
  Agreement: undefined;
  Privacy: undefined;
  Terms: undefined;
  Chat: undefined;
  ProfileSettings: undefined;
  EditLocation: undefined;
  LocationDebug: undefined;
  CreateShift: undefined;
};

export type OnboardingStackParamList = {
  Welcome: undefined;
};
