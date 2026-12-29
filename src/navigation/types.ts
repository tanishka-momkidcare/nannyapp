export type AuthStackParamList = {
  SignIn: undefined;
  SignUp: undefined;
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
  LocationPermission: undefined;
  JobLocationSetup: undefined;
  MainTabs: {screen: keyof BottomTabParamList} | undefined;
  BankAccount: undefined;
  Earnings: undefined;
  Insurance: undefined;
  ReferEarn: undefined;
  About: undefined;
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
