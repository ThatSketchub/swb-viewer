/**
 * The texts of the blocks at the top of the scripts, by event. `{target}` is the name of the view or
 * component that the event belongs to.
 *
 * Some of them look like mistakes, for example the ones with two spaces or without the name of the event.
 * They are what Sketchware Pro shows.
 */
export const EVENT_SPECS: Record<string, string> = {
  // The activity
  initializeLogic: "On activity create",
  onBackPressed: "On back button press",
  onPostCreate: "On activity start-up complete",
  onStart: "On activity becoming visible",
  onResume: "On activity resume",
  onPause: "On activity pause",
  onStop: "On activity no longer visible",
  onDestroy: "On activity destroyed",
  onSaveInstanceState: "When onSaveInstanceState",
  onRestoreInstanceState: "When onRestoreInstanceState",
  onCreateOptionsMenu: "When onCreateOptionsMenu",
  onOptionsItemSelected: "When {target} %d.id %s.title",
  onCreateContextMenu: "When onCreateContextMenu",
  onContextItemSelected: "When onContextItemSelected",
  onActivityResult: "OnActivityResult %d.requestCode %d.resultCode %m.intent.data",
  Import: "create new import",

  // Any view
  onClick: "When {target} clicked",
  // The name of this event really begins with a space.
  " onLongClick": "when {target} long clicked",

  // CheckBox, Switch, EditText and SeekBar
  onCheckedChange: "When {target} checkChanged %b.isChecked",
  onTextChanged: "When {target} textChanged %s.charSeq",
  onProgressChanged: "When {target} progressChanged %d.progressValue",
  onStartTrackingTouch: "When {target} onStartTrackingTouch",
  onStopTrackingTouch: "When {target} onStopTrackingTouch",

  // RatingBar, SearchView and SwipeRefreshLayout
  onRatingChanged: "When {target} onRatingChanged %d.value",
  onQueryTextSubmit: "When {target} onQueryTextSubmit %s.charSeq",
  onQueryTextChanged: "When {target} onQueryTextChanged %s.charSeq",
  onSwipeRefreshLayout: "when {target} refresh",

  // Spinner, ListView, GridView and RecyclerView
  onItemSelected: "When {target} itemSelected %d.position",
  onItemClicked: "When {target} itemClicked %d.position",
  onItemLongClicked: "When {target} itemLongClicked %d.position",
  onBindCustomView: "When {target} onBindCustomView %m.listMap.data %d.position",
  onScrollChanged: "When {target}: onScrollChanged %d.scrollState",
  onScrolled: "When {target} onScrolled %d.firstVisibleItem %d.visibleItemCount %d.totalItemCount",
  onRecyclerScrollChanged: "When  {target} onRecyclerScrollChanged %d.scrollState",
  onRecyclerScrolled: "When  {target} onRecyclerScrolled %d.offsetX %d.offsetY",

  // CalendarView, DatePicker and TimePicker
  onDateChange: "When {target} onDateChange %d.year %d.month %d.day",
  onDateChanged: "When {target} onDateChanged %d.year %d.month %d.day",
  onTimeChanged: "When {target} onTimeChanged %d.hour %d.minute",

  // WebView, VideoView and MapView
  onPageStarted: "When {target} pageStarted %s.url",
  onPageFinished: "When {target} pageFinished %s.url",
  onPrepared: "When {target} onPrepared",
  onError: "When {target} onError %d.what %d.extra",
  onCompletion: "When {target} onCompletion",
  onMapReady: "When {target} onMapReady",
  onMarkerClicked: "When {target} onMarkerClicked %s.id",

  // ViewPager, TabLayout and BottomNavigationView
  onPageScrolled:
    "When {target} onPageScrolled %d.position %d.positionOffset %d.positionOffsetPixels",
  onPageSelected: "{target}: onPageSelected %d.position",
  onPageChanged: "When {target} onPageScrollStateChanged %d.scrollState",
  onTabSelected: "{target}: onTabSelected %d.position",
  onTabUnselected: "{target}: onTabUnselected %d.position",
  onTabReselected: "{target}: onTabReselected %d.position",
  onTabLayoutNewTabAdded: "{target} return tab title %d.position",
  onNavigationItemSelected: "When {target} onNavigationItemSelected %d.itemId",

  // PatternLockView and WaveSideBar
  onPatternLockStarted: "When {target} onPatternLockStarted",
  onPatternLockProgress: "When {target} onPatternLockProgress %m.listStr.pattern",
  onPatternLockComplete: "When {target} onPatternLockComplete %m.listStr.pattern",
  onPatternLockCleared: "When {target} onPatternLockCleared",
  onLetterSelected: "When {target} onLetterSelected %s.index",

  // AdView
  onBannerAdLoaded: "{target}: onAdLoaded",
  onBannerAdFailedToLoad: "{target}: onBannerAdFailedToLoad %d.errorCode %s.errorMessage",
  onBannerAdOpened: "{target}: onAdOpened",
  onBannerAdClicked: "{target}: onAdClicked",
  onBannerAdClosed: "{target}: onAdClosed",

  // InterstitialAd and RewardedVideoAd
  onInterstitialAdLoaded: "{target}: onAdLoaded",
  onInterstitialAdFailedToLoad:
    "{target}: onInterstitialAdFailedToLoad %d.errorCode %s.errorMessage",
  onRewardAdLoaded: "{target}: onRewardAdLoaded",
  onRewardAdFailedToLoad: "{target}: onRewardAdFailedToLoad %d.errorCode %s.errorMessage",
  onUserEarnedReward: "{target}: onUserEarnedReward %d.rewardAmount %s.rewardType",
  onAdShowedFullScreenContent: "{target}: onAdShowedFullScreenContent",
  onAdDismissedFullScreenContent: "{target}: onAdDismissedFullScreenContent",
  onAdFailedToShowFullScreenContent:
    "{target}: onAdFailedToShowFullScreenContent %d.errorCode %s.errorMessage",

  // Ads in older projects
  onAdLoaded: "onAdLoaded",
  onAdFailedToLoad: "onAdFailedToLoad %d.errorCode",
  onAdOpened: "onAdOpened",
  onAdClosed: "onAdClosed",

  // ObjectAnimator and Gyroscope
  onAnimationStart: "When {target} onAnimationStart",
  onAnimationEnd: "When {target} onAnimationEnd",
  onAnimationCancel: "When {target} onAnimationCancel",
  onSensorChanged: "onSensorChanged %d.x %d.y %d.z",

  // DatePickerDialog and TimePickerDialog
  onDateSet: "When {target} onDateSet %d.year %d.month %d.day",
  onTimeSet: "When {target} onTimeSet %d.hour %d.minute",

  // FragmentAdapter
  onTabAdded: "CharSequence getPageTitle %d.position",
  onFragmentAdded: "Fragment getItem %d.position",

  // AsyncTask
  onPreExecute: "{target} onPreExecute ",
  doInBackground: "{target} doInBackground %s.param",
  onProgressUpdate: "{target} onProgressUpdate progress %d.value",
  onPostExecute: "{target} onPostExecute result %s.result",

  // Camera and FilePicker
  onPictureTaken: "When {target} onPictureTaken %s.filePath",
  onPictureTakenCancel: "When {target} onPictureTakenCancel",
  onFilesPicked: "When {target} onFilesPicked %m.listStr.filePath",
  onFilesPickedCancel: "When {target} onFilesPickedCancel",

  // RequestNetwork and SpeechToText
  onResponse: "When {target} onResponse %s.tag %s.response %m.varMap.responseHeaders",
  onErrorResponse: "When {target} onErrorResponse %s.tag %s.message",
  onSpeechResult: "When {target} onSpeechResult %s.result",
  onSpeechError: "When {target} onSpeechError %s.errorMessage",

  // BluetoothConnect and LocationManager
  onConnected: "When {target} onConnected %s.tag %m.varMap.deviceData",
  onDataReceived: "When {target} onDataReceived %s.tag %s.data",
  onDataSent: "When {target} onDataSent %s.tag %s.data",
  onConnectionError: "When {target} onConnectionError %s.tag %s.connectionState %s.errorMessage",
  onConnectionStopped: "When {target} onConnectionStopped %s.tag",
  onLocationChanged: "When {target} onLocationChanged %d.lat %d.lng %d.acc",

  // Firebase
  onChildAdded: "When {target} onChildAdded %s.childKey %m.varMap.childValue",
  onChildChanged: "When {target} onChildChanged %s.childKey %m.varMap.childValue",
  onChildRemoved: "When {target} onChildRemoved %s.childKey %m.varMap.childValue",
  onCancelled: "When {target} onCancelled %d.errorCode %s.errorMessage",

  // Firebase Storage
  onUploadProgress: "When {target} onUploadProgress %d.progressValue",
  onDownloadProgress: "When {target} %d.progressValue",
  onUploadSuccess: "When {target} onUploadSuccess %s.downloadUrl",
  onDownloadSuccess: "When {target} onDownloadSuccess %d.totalByteCount",
  onDeleteSuccess: "When {target} onDeleteSuccess",
  onFailure: "When {target} onFailure %s.message",

  // Firebase Auth
  onCreateUserComplete: "onCreateUserComplete %b.success %s.errorMessage",
  onSignInUserComplete: "onSignInUserComplete %b.success %s.errorMessage",
  onResetPasswordEmailSent: "onResetPasswordEmailSent %b.success",
  onUpdateEmailComplete: "When {target} onUpdateEmailComplete %b.success %s.errorMessage",
  onUpdatePasswordComplete: "When {target} onUpdatePasswordComplete %b.success %s.errorMessage",
  onUpdateProfileComplete: "When {target} onUpdateProfileComplete %b.success %s.errorMessage",
  onEmailVerificationSent: "When {target} onEmailVerificationSent %b.success %s.errorMessage",
  onDeleteUserComplete: "When {target} onDeleteUserComplete %b.success %s.errorMessage",

  // Sign-in with a phone number or with Google
  signInWithPhoneAuthComplete:
    "When {target} signInWithPhoneAuthComplete %b.success %s.errorMessage",
  onVerificationCompleted:
    "When {target} onVerificationCompleted %m.PhoneAuthCredential.credential",
  onVerificationFailed: "When {target} onVerificationFailed %s.exception",
  onCodeSent: "When {target} onCodeSent %s.verificationId %m.FirebasePhoneAuth.token",
  onGoogleSignIn: "When {target} onGoogleSignIn %b.success %s.errorMessage",
  onAccountPicker: "When {target} onAccountPicker %m.GoogleSignInAccount.task",
  onAccountPickerCancelled: "When {target} onAccountPickerCancelled",

  // Firebase Dynamic Links
  onSuccessLink: "When {target} onSuccessLink %s.link",
  onFailureLink: "When {target} onFailureLink %s.errorMessage",

  // A more block brings its own text.
  moreBlock: "",
};
