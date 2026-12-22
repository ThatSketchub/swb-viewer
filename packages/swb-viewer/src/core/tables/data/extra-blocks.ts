/**
 * The blocks that Sketchware Pro adds to the classic ones.
 *
 * One line is `opCode: [shape, text, Java code]`. The code has a `%s` or `%1$s` for every value, and for
 * the blocks inside a loop. Its lines end with `\n`.
 *
 * The shapes are the ones that the palette of Sketchware Pro hands out, because scripts have these. Its own
 * list of blocks says something else for a few, such as `isConnected` and the blocks that return a value.
 */
import type { BlockColor } from "./colors";

/** What there is to know about one block. `spec2` is the text between its two parts. */
export type ExtraBlockRow = [
  type: string,
  spec: string,
  code: string,
  more?: { typeName?: string; spec2?: string },
];

/** Blocks with the same color. */
export interface ExtraBlockGroup {
  color: BlockColor;
  blocks: Record<string, ExtraBlockRow>;
}

function lines(...parts: string[]): string {
  return parts.join("\n");
}

/**
 * Gives the video of a link or of a video id to the player as soon as it is ready. `cueVideo` waits for a
 * tap, `loadVideo` starts at once.
 */
function youTubeListener(method: "cueVideo" | "loadVideo"): string {
  return lines(
    "%1$s.addYouTubePlayerListener(new AbstractYouTubePlayerListener() {",
    "  @Override",
    "  public void onReady(@NonNull YouTubePlayer youTubePlayer) {",
    "    String videoId = %2$s;",
    '    if (videoId != null && videoId.contains("://")) {',
    '      if (videoId.contains("v=")) {',
    '        videoId = videoId.split("v=")[1].split("&")[0];',
    '      } else if (videoId.contains("youtu.be/")) {',
    '        videoId = videoId.substring(videoId.indexOf("youtu.be/") + 9).split("[?&]")[0];',
    '      } else if (videoId.contains("/shorts/")) {',
    '        videoId = videoId.substring(videoId.indexOf("/shorts/") + 8).split("[?&]")[0];',
    '      } else if (videoId.contains("/embed/")) {',
    '        videoId = videoId.substring(videoId.indexOf("/embed/") + 7).split("[?&]")[0];',
    "      }",
    "    }",
    `    youTubePlayer.${method}(videoId, 0);`,
    "    %3$s",
    "  }",
    "});",
  );
}

/** Every block that Sketchware Pro adds. */
export const EXTRA_BLOCKS: readonly ExtraBlockGroup[] = [
  {
    // Conditions, loops and `return`.
    color: "#e1a92a",
    blocks: {
      caseStrAnd: [" ", "case %s and", "case %s:"],
      caseNumAnd: [" ", "case %d and", "case ((int)%s):"],
      continue: ["f", "continue", "continue;"],
      isEmpty: ["b", "%s isEmpty", "%s.isEmpty()"],
      instanceOfOperator: ["b", "%s instanceOf %s", "%1$s instanceof %2$s"],
      returnMap: ["f", "return %m.varMap", "return %s;"],
      returnListStr: ["f", "return %m.listStr", "return %s;"],
      returnListMap: ["f", "return %m.listMap", "return %s;"],
      returnView: ["f", "return %m.view", "return %s;"],
      repeatKnownNum: [
        "c",
        "repeat %d: %s.inputOnly ++",
        lines("for (int %2$s = 0; %2$s < (int)(%1$s); %2$s++) {", "%3$s", "}"),
      ],
      whileLoop: ["c", "while %b", lines("while(%s) {", "%s", "}")],
      tryCatch: [
        "e",
        "try",
        lines("try {", "%s", "} catch (Exception e) {", "%s", "}"),
        { spec2: "catch" },
      ],
      switchStr: ["c", "switch %s", lines("switch(%s) {", "%s", "}")],
      switchNum: ["c", "switch %d", lines("switch((int)%s) {", "%s", "}")],
      caseStr: ["c", "case %s", lines("case %s: {", "%s", "break;", "}")],
      caseNum: ["c", "case %d", lines("case ((int)%s): {", "%s", "break;", "}")],
      defaultSwitch: ["c", "default", lines("default: {", "%s", "break;", "}")],
      returnString: ["f", "return %s", "return (%s);"],
      returnNumber: ["f", "return %d", "return (%s);"],
      returnBoolean: ["f", "return %b", "return (%s);"],
      RepeatKnownNumDescending: [
        "c",
        "repeat %d: %s.inputOnly --",
        lines("for (int %2$s = ((int) %1$s - 1); %2$s > -1; %2$s--) {", "%3$s", "}"),
      ],
    },
  },
  {
    color: "#e1a928",
    blocks: {
      ternaryString: ["s", "%b ? %s : %s", "%s ? %s : %s"],
      ternaryNumber: ["d", "%b ? %d : %d", "%s ? (int)%s : (int)%s"],
      forLoopIncrease: [
        "c",
        "for %m.varInt = %d; %b; %m.varInt++",
        lines("for (%s = %s; %s; %s++) {", "%s", "}"),
      ],
    },
  },
  {
    // Maps and imports.
    color: "#ee7d15",
    blocks: {
      mapContainValue: ["b", "%m.varMap contain value %s", "%s.containsValue(%s)"],
      hashmapGetNumber: ["d", "%m.varMap get number key %s", "(double)%s.get(%s)"],
      hashmapPutNumber: [" ", "%m.varMap put key %s value int %d", "%s.put(%s, (int)(%s));"],
      hashmapPutNumber2: [" ", "%m.varMap put key %s value double %d", "%s.put(%s, (double)(%s));"],
      hashmapGetBoolean: ["b", "%m.varMap get boolean key %s", "(boolean)%s.get(%s)"],
      hashmapPutBoolean: [" ", "%m.varMap put key %s value %b", "%s.put(%s, %s);"],
      hashmapGetMap: ["a", "%m.varMap get Map key %s", "(HashMap<String,Object>)%s.get(%s)"],
      hashmapPutMap: [" ", "%m.varMap put key %s value %m.varMap", "%s.put(%s, %s);"],
      hashmapListstr: [
        "l",
        "%m.varMap get List String key %s",
        "(ArrayList<String>)%s.get(%s)",
        { typeName: "List String" },
      ],
      hashmapPutListstr: [" ", "%m.varMap put key %s value %m.listStr", "%s.put(%s, %s);"],
      hashmapGetListmap: [
        "l",
        "%m.varMap get List Map key %s",
        "(ArrayList<HashMap<String,Object>>)%s.get(%s)",
        { typeName: "List Map" },
      ],
      hashmapPutListmap: [" ", "%m.varMap put key %s value %m.listMap", "%s.put(%s, %s);"],

      customImport: [" ", "import %s.import", "import %s;"],
      customImport2: [" ", "import %m.import", "import %s;"],
    },
  },
  {
    // Lists.
    color: "#cc5b22",
    blocks: {
      listAddAll: [" ", "%m.listStr addAll from %m.list", "%1$s.addAll(%2$s);"],
      reverseList: [" ", "reverse %m.list", "Collections.reverse(%s);"],
      shuffleList: [" ", "shuffle %m.list", "Collections.shuffle(%s);"],
      sortList: [" ", "sort %m.listStr", "Collections.sort(%s);"],
      sortListnum: [" ", "sort %m.listInt", "Collections.sort(%s);"],
      swapInList: [
        " ",
        "swap %m.list position %d with %d",
        "Collections.swap(%s, (int)(%s), (int)(%s));",
      ],
      getMapAtPosListmap: ["a", "get Map at %d of %m.listMap", "%2$s.get((int)(%1$s))"],
      setMapAtPosListmap: [
        " ",
        "set %m.varMap at %d of %m.listMap",
        "%3$s.set((int)(%2$s), %1$s);",
      ],
      setAtPosListstr: [" ", "set %s at %d of %m.listStr", "%3$s.set((int)%2$s, %1$s);"],
      setAtPosListnum: [" ", "set %d at %d of %m.listInt", "%3$s.set((int)%2$s, %1$s);"],
    },
  },
  {
    color: "#cc5b21",
    blocks: {
      sortListmap: [
        " ",
        "sort %m.listMap key %s isNumber %b isAscending %b",
        "SketchwareUtil.sortListMap(%s, %s, %s, %s);",
      ],
      deleteMapFromListmap: [" ", "delete %m.varMap of %m.listMap", "%2$s.remove(%1$s);"],
    },
  },
  {
    // Text and numbers.
    color: "#5cb722",
    blocks: {
      strParseInteger: ["d", "parse int %s", "Integer.parseInt(%s)"],
      stringSubSingle: ["s", "%s subString %d", "%1$s.substring(%2$s)"],
      GsonListTojsonString: ["s", "%m.list to JSON String", "new Gson().toJson(%s)"],
      GsonStringToListString: [
        " ",
        "JSON %s to %m.listStr",
        "%2$s = new Gson().fromJson(%1$s, new TypeToken<ArrayList<String>>(){}.getType());",
      ],
      GsonStringToListNumber: [
        " ",
        "JSON %s to %m.listInt",
        "%2$s = new Gson().fromJson(%1$s, new TypeToken<ArrayList<Double>>(){}.getType());",
      ],
      addSourceDirectly: [" ", "add source directly %s.inputOnly", "%s"],
      asdBoolean: ["b", "boolean %s.inputOnly", "%s"],
      asdNumber: ["d", "number %s.inputOnly", "%s"],
      asdString: ["s", "string %s.inputOnly", "%s"],
    },
  },
  {
    color: "#5cb721",
    blocks: {
      html: ["s", "html %s", "Html.fromHtml(%s)"],
      reverse: ["s", "reverse %s", "new StringBuilder(%s).reverse().toString()"],
      toHashCode: ["d", "toHashCode %s", "%s.hashCode()"],
      stringMatches: ["b", "%s matches RegExp %s", "%s.matches(%s)"],
      stringReplaceFirst: ["s", "%s replace first RegExp %s with %s", "%s.replaceFirst(%s, %s)"],
      stringReplaceAll: ["s", "%s replace all RegExp %s with %s", "%s.replaceAll(%s, %s)"],
      stringSplitToList: [
        " ",
        "split %s RegExp %s into %m.listStr",
        "%3$s = new ArrayList<String>(Arrays.asList(%1$s.split(%2$s)));",
      ],
    },
  },
  {
    // Files.
    color: "#a1887f",
    blocks: {
      fileutilcopydir: [" ", "copy dir path %s to path %s", "FileUtil.copyDir(%1$s, %2$s);"],
      fileCanExecute: ["b", "%m.File canExecute", "%s.canExecute()"],
      fileCanRead: ["b", "%m.File canRead", "%s.canRead()"],
      fileCanWrite: ["b", "%m.File canWrite", "%s.canWrite()"],
      fileGetName: ["s", "%m.File getName", "%s.getName()"],
      fileGetParent: ["s", "%m.File getParent", "%s.getParent()"],
      fileGetPath: ["s", "%m.File getPath", "%s.getPath()"],
      fileIsHidden: ["b", "%m.File isHidden", "%s.isHidden()"],
      getAssetFile: [
        " ",
        "%m.inputstream getFileFromAsset path %s",
        "java.io.InputStream %s = getAssets().open(%s);",
      ],
      renameFile: [
        " ",
        "rename file path %s to %s",
        lines(
          "{",
          "java.io.File dYx4Y = new java.io.File(%1$s);",
          "java.io.File e5Cyk = new java.io.File(%2$s);",
          "dYx4Y.renameTo(e5Cyk);",
          "}",
        ),
      ],
      copyAssetFile: ["s", "%m.inputstream to String", "SketchwareUtil.copyFromInputStream(%s)"],
    },
  },
  {
    // Views.
    color: "#4a6cd4",
    blocks: {
      // Any view
      checkViewVisibility: [
        "b",
        "visibility of %m.view equals %m.visible",
        "%s.getVisibility() == View.%s",
      ],
      viewGetChildAt: ["v", "%m.view getChildAt %d", "%1$s.getChildAt(%2$s)", { typeName: "View" }],
      viewOnClick: [
        "c",
        "When %m.view clicked",
        lines(
          "%s.setOnClickListener(new View.OnClickListener() {",
          "@Override",
          "public void onClick(View _view) {",
          "%s",
          "}",
          "});",
        ),
      ],
      performClick: [" ", "%m.view performClick", "%s.performClick();"],
      getHeight: ["d", "%m.view getHeight", "%s.getHeight()"],
      getWidth: ["d", "%m.view getWidth", "%s.getWidth()"],
      removeView: [" ", "%m.view removeView %m.view", "%s.removeView(%s);"],
      removeViews: [" ", "%m.view removeAllViews", "%s.removeAllViews();"],
      addView: [" ", "%m.view addView %m.view", "%s.addView(%s);"],
      addViews: [" ", "%m.view addView %m.view index %d", "%s.addView(%s, %s);"],
      setGravity: [
        " ",
        "%m.view setGravity %m.gravity_v %m.gravity_h",
        "%s.setGravity(Gravity.%s | Gravity.%s);",
      ],
      setElevation: [" ", "%m.view setElevation %d", "%s.setElevation((float)%s);"],
      setColorFilterView: [
        " ",
        "%m.view setColorFilter %m.color with %m.porterduff",
        "%s.getBackground().setColorFilter(%s, PorterDuff.Mode.%s);",
      ],
      setCornerRadiusView: [
        " ",
        "%m.view setCornerRadius %d color %m.color",
        "%s.setBackground(new GradientDrawable() { public GradientDrawable getIns(int a, int b) { this.setCornerRadius(a); this.setColor(b); return this; } }.getIns((int)%s, %s));",
      ],
      setGradientBackground: [
        " ",
        "%m.view setGradientBackground %m.color and %m.color",
        "%s.setBackground(new GradientDrawable(GradientDrawable.Orientation.BR_TL, new int[] {%s,%s}));",
      ],
      setStrokeView: [
        " ",
        "%m.view setStroke %d strokeColor %m.color bgColor %m.color",
        "%s.setBackground(new GradientDrawable() { public GradientDrawable getIns(int a, int b, int c) { this.setStroke(a, b); this.setColor(c); return this; } }.getIns((int)%s, %s, %s));",
      ],
      setRadiusAndStrokeView: [
        " ",
        "%m.view setCornerRadius %d stroke %d strokeColor %m.color bgColor %m.color",
        "%s.setBackground(new GradientDrawable() { public GradientDrawable getIns(int a, int b, int c, int d) { this.setCornerRadius(a); this.setStroke(b, c); this.setColor(d); return this; } }.getIns((int)%s, (int)%s, %s, %s));",
      ],
      showSnackbar: [
        "c",
        "%m.view showSnackbar text %s actionText %s onClick",
        lines(
          "com.google.android.material.snackbar.Snackbar.make(%s, %s, com.google.android.material.snackbar.Snackbar.LENGTH_SHORT).setAction(%s, new View.OnClickListener(){",
          "@Override",
          "public void onClick(View _view) {",
          "%s",
          "}",
          "}).show();",
        ),
      ],
      setBgDrawable: [
        " ",
        "%m.view setBackgroundDrawable %m.drawable",
        "%s.setBackgroundDrawable(getResources().getDrawable(R.drawable.%s));",
      ],
      viewOnLongClick: [
        "c",
        "When %m.view long clicked",
        lines(
          "%s.setOnLongClickListener(new View.OnLongClickListener() {",
          "@Override",
          "public boolean onLongClick(View _view) {",
          "%s",
          "return true;",
          "}",
          "});",
        ),
      ],
      viewOnTouch: [
        "c",
        "When %m.view touched",
        lines(
          "%s.setOnTouchListener(new View.OnTouchListener(){",
          "@Override",
          "public boolean onTouch(View _view, MotionEvent _motionEvent){",
          "%s",
          "return true;",
          "}",
          "});",
        ),
      ],

      // Text
      EditTextdiableSuggestion: [
        " ",
        "%m.edittext disable suggestions",
        "%s.setInputType(InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS);",
      ],
      EditTextLines: [" ", "%m.edittext set lines %d", "%s.setLines(%s);"],
      EditTextSingleLine: [" ", "%m.edittext singleLine? %b", "%s.setSingleLine(%2$s);"],
      EditTextShowError: [" ", "%m.edittext show error %s", "((EditText)%s).setError(%s);"],
      EditTextSelectAll: [" ", "%m.edittext select all text", "((EditText)%s).selectAll();"],
      EditTextSetSelection: [
        " ",
        "%m.edittext set selection start %d end %d",
        "((EditText)%s).setSelection((int)%s, (int)%s);",
      ],
      EditTextSetMaxLines: [
        " ",
        "%m.edittext set max lines %d",
        "((EditText)%s).setMaxLines((int)%s);",
      ],
      EdittextGetselectionStart: ["d", "%m.edittext get selection start", "%s.getSelectionStart()"],
      EdittextGetselectionEnd: ["d", "%m.edittext get selection end", "%s.getSelectionEnd()"],
      autoComSetData: [
        " ",
        "%m.actv setListData %m.listStr",
        "%s.setAdapter(new ArrayAdapter<String>(getBaseContext(), android.R.layout.simple_list_item_1, %s));",
      ],
      setThreshold: [" ", "%m.mactv setThreshold %d", "%s.setThreshold(%s);"],
      setTokenizer: [
        " ",
        "%m.mactv CommaTokenizer",
        "%s.setTokenizer(new MultiAutoCompleteTextView.CommaTokenizer());",
      ],
      multiAutoComSetData: [
        " ",
        "%m.mactv setListData %m.listStr",
        "%s.setAdapter(new ArrayAdapter<String>(getBaseContext(), android.R.layout.simple_list_item_1, %s));",
      ],
      setTextSize: [" ", "%m.textview setTextSize %d", "%s.setTextSize((int)%s);"],

      // TextInputLayout
      tilSetBoxBgColor: [
        " ",
        "%m.textinputlayout setBoxBackgroundColor %m.color",
        "%s.setBoxBackgroundColor(%s);",
      ],
      tilSetBoxStrokeColor: [
        " ",
        "%m.textinputlayout setBoxStrokeColor %m.color",
        "%s.setBoxStrokeColor(%s);",
      ],
      tilSetBoxBgMode: [
        " ",
        "%m.textinputlayout setBoxBackgroundMode %m.til_box_mode",
        "%s.setBoxBackgroundMode(TextInputLayout.BOX_BACKGROUND_%s);",
      ],
      tilSetBoxCornerRadii: [
        " ",
        "%m.textinputlayout setBoxCornerRadius TL %d TR %d BL %d BR %d ",
        "%s.setBoxCornerRadii((float)%s, (float)%s, (float)%s, (float)%s);",
      ],
      tilSetError: [" ", "%m.textinputlayout setError %s ", "%s.setError(%s);"],
      tilSetErrorEnabled: [
        " ",
        "%m.textinputlayout setErrorEnabled %b ",
        "%s.setErrorEnabled(%s);",
      ],
      tilSetCounterEnabled: [
        " ",
        "%m.textinputlayout setCounterEnabled %b ",
        "%s.setCounterEnabled(%s);",
      ],
      tilSetCounterMaxLength: [
        " ",
        "%m.textinputlayout setCounterMaxLength %d ",
        "%s.setCounterMaxLength(%s);",
      ],
      tilGetCounterMaxLength: [
        "d",
        "%m.textinputlayout getCounterMaxLength",
        "%s.getCounterMaxLength()",
      ],

      // CheckBox and ImageView
      setImageIdentifier: [
        " ",
        "%m.imageview set image by name %s",
        '%s.setImageResource(getResources().getIdentifier(%s, "drawable", getPackageName()));',
      ],
      setImageCustomRes: [
        " ",
        "%m.imageview setImage %m.image",
        "%s.setImageResource(R.drawable.%s);",
      ],
      checkboxOnChecked: [
        "c",
        "When %m.checkbox checked",
        lines(
          "%s.setOnCheckedChangeListener(new CompoundButton.OnCheckedChangeListener() {",
          "@Override",
          "public void onCheckedChanged(CompoundButton cb, boolean isChecked) {",
          "%s",
          "}});",
        ),
      ],
      checkboxIsChecked: ["b", "isChecked", "isChecked"],

      // RatingBar, Spinner and TimePicker
      getRating: ["d", "%m.ratingbar getRating", "%s.getRating()"],
      setRating: [" ", "%m.ratingbar setRating%d", "%s.setRating((float)%s);"],
      setNumStars: [" ", "%m.ratingbar setNumStars %d", "%s.setNumStars((int)%s);"],
      setStepSize: [" ", "%m.ratingbar setStepSize %d", "%s.setStepSize((float)%s);"],
      timepickerSetIs24Hour: [" ", "%m.timepicker setIs24Hour %b", "%s.setIs24HourView(%s);"],
      timepickerSetCurrentHour: [
        " ",
        "%m.timepicker setCurrentHour %d",
        "%s.setCurrentHour((int)%s);",
      ],
      timepickerSetCurrentMinute: [
        " ",
        "%m.timepicker setCurrentMinute%d",
        "%s.setCurrentMinute((int)%s);",
      ],
      timepickerSetHour: [" ", "%m.timepicker setHour %d", "%s.setHour((int)%s);"],
      timepickerSetMinute: [" ", "%m.timepicker setMinute%d", "%s.setMinute((int)%s);"],
      spnSetCustomViewData: [" ", "%m.spinner setSpinnerCustomViewData %m.listMap", ""],

      // ListView
      refreshingList: [" ", "%m.listview invalidate views", "%s.invalidateViews();"],
      ListViewAddHeader: [
        " ",
        "%m.listview add Header view %m.view data %s selectable? %b",
        "%s.addHeaderView(%s,%s,%s);",
      ],
      ListViewAddFooter: [
        " ",
        "%m.listview add Footer view %m.view data %s selectable? %b",
        "%s.addFooterView(%s,%s,%s);",
      ],
      listViewRemoveHeader: [" ", "%m.listview remove Header %m.view", "%s.removeHeaderView(%s);"],
      listViewRemoveFooter: [" ", "%m.listview remove Footer %m.view", "%s.removeFooterView(%s);"],
      listViewSetSelection: [" ", "%m.listview set selection %d", "%s.setSelection((int)%s);"],
      notifyDataSetChanged: [" ", "RefreshData", "notifyDataSetChanged();"],
      getLastVisiblePosition: [
        "d",
        "%m.listview getLastVisiblePosition",
        "%s.getLastVisiblePosition()",
      ],
      listscrollparam: ["d", "%m.listscrollparam", "ListView.%s"],
      listSetSelector: [" ", "%m.listview setSelector %m.color", "%s.setSelector(%s);"],
      listSetTranscriptMode: [
        " ",
        "%m.listview setTranscriptMode %m.transcriptmode",
        "%s.setTranscriptMode(ListView.%s);",
      ],
      listSetStackFromBottom: [
        " ",
        "%m.listview setStackFromBottom %b",
        "%s.setStackFromBottom(%s);",
      ],

      // GridView
      gridSetCustomViewData: [" ", "%m.gridview setGridCustomViewData %m.listMap", ""],
      gridSetNumColumns: [" ", "%m.gridview setNumColumns %d", "%s.setNumColumns((int)%s);"],
      gridSetColumnWidth: [" ", "%m.gridview setColumnWidth %d", "%s.setColumnWidth((int)%s);"],
      gridSetVerticalSpacing: [
        " ",
        "%m.gridview setVerticalSpacing %d",
        "%s.setVerticalSpacing((int)%s);",
      ],
      gridSetHorizontalSpacing: [
        " ",
        "%m.gridview setHorizontalSpacing %d",
        "%s.setHorizontalSpacing((int)%s);",
      ],
      gridSetStretchMode: [
        " ",
        "%m.gridview setStretchMode %m.gridstretchmode",
        "%s.setStretchMode(GridView.%s);",
      ],

      // RecyclerView
      setRecyclerViewLayoutParams: [
        " ",
        "set RecyclerViewLayoutParams width %m.LayoutParam height %m.LayoutParam",
        lines(
          "RecyclerView.LayoutParams _lp = new RecyclerView.LayoutParams(ViewGroup.LayoutParams.%s, ViewGroup.LayoutParams.%s);",
          "_view.setLayoutParams(_lp);",
        ),
      ],
      recyclerSetCustomViewData: [" ", "%m.recyclerview setRecyclerCustomViewData %m.listMap", ""],
      recyclerSetLayoutManager: [
        " ",
        "%m.recyclerview setLayoutManager",
        "%s.setLayoutManager(new LinearLayoutManager(this));",
      ],
      recyclerSetLayoutManagerHorizontal: [
        " ",
        "%m.recyclerview set Horizontal LayoutManager",
        "%s.setLayoutManager(new LinearLayoutManager(this,LinearLayoutManager.HORIZONTAL, false));",
      ],
      recyclerSetHasFixedSize: [
        " ",
        "%m.recyclerview setHasFixedSize %b",
        "%s.setHasFixedSize(%s);",
      ],
      recyclerSmoothScrollToPosition: [
        " ",
        "%m.recyclerview smoothScrollToPosition %d",
        "%s.smoothScrollToPosition((int)%s);",
      ],
      recyclerScrollToPositionWithOffset: [
        " ",
        "%m.recyclerview scrollToPosition %d offset %d ",
        " ((LinearLayoutManager) %s.getLayoutManager()).scrollToPositionWithOffset((int)%s, (int)%s);",
      ],
      recyclerscrollparam: ["d", "%m.recyclerscrollparam", "RecyclerView.%s"],

      // ViewPager and TabLayout
      addTab: [" ", "%m.tablayout addTabTitle %s", "%1$s.addTab(%1$s.newTab().setText(%2$s));"],
      setupWithViewPager: [
        " ",
        "%m.tablayout setupWithViewPager %m.viewpager",
        "%s.setupWithViewPager(%s);",
      ],
      setInlineLabel: [" ", "%m.tablayout setInlineLabel %b", "%s.setInlineLabel(%s);"],
      setTabTextColors: [
        " ",
        "%m.tablayout setTabTextColors Normal %m.color Selected %m.color",
        "%s.setTabTextColors(%s, %s);",
      ],
      setTabRippleColor: [
        " ",
        "%m.tablayout setTabRippleColor %m.color",
        lines(
          "%s.setTabRippleColor(new android.content.res.ColorStateList(new int[][]{new int[]{android.R.attr.state_pressed}}, ",
          "",
          "new int[] {%s}));",
        ),
      ],
      setSelectedTabIndicatorColor: [
        " ",
        "%m.tablayout setSelectedTabIndicatorColor %m.color",
        "%s.setSelectedTabIndicatorColor(%s);",
      ],
      setSelectedTabIndicatorHeight: [
        " ",
        "%m.tablayout setSelectedTabIndicatorHeight %d",
        "%s.setSelectedTabIndicatorHeight(%s);",
      ],
      returnTitle: ["f", "return Title %s", "return %s;"],
      returnFragment: ["f", "return Fragment %m.activity", "return new %s();"],
      pagerscrollparam: ["d", "%m.pagerscrollparam", "ViewPager.%s"],
      pagerSetCustomViewData: [" ", "%m.viewpager setPagerCustomViewData %m.listMap", ""],
      pagerSetFragmentAdapter: [
        " ",
        "%m.viewpager setFragmentAdapter %m.fragmentAdapter TabCount %d",
        lines("%2$s.setTabCount(%3$s);", "%1$s.setAdapter(%2$s);"),
      ],
      pagerGetOffscreenPageLimit: [
        "d",
        "%m.viewpager getOffscreenPageLimit",
        "%s.getOffscreenPageLimit()",
      ],
      pagerSetOffscreenPageLimit: [
        " ",
        "%m.viewpager setOffscreenPageLimit %d",
        "%s.setOffscreenPageLimit((int)%s);",
      ],
      pagerGetCurrentItem: ["d", "%m.viewpager getCurrentItem", "%s.getCurrentItem()"],
      pagerSetCurrentItem: [" ", "%m.viewpager setCurrentItem %d", "%s.setCurrentItem((int)%s);"],
      ViewPagerNotifyOnDtatChange: [
        " ",
        "%m.viewpager notifyDataSetChanged",
        "((PagerAdapter)%s.getAdapter()).notifyDataSetChanged();",
      ],

      // Menus
      menuItemSetVisible: [" ", "%m.MenuItem setVisible %b", "%1$s.setVisible(%2$s);"],
      menuItemSetEnabled: [" ", "%m.MenuItem setEnabled %b", "%1$s.setEnabled(%2$s);"],
      menuFindItem: [
        "v",
        "MenuItem findItem %s.inputOnly",
        "menu.findItem(%s)",
        { typeName: "MenuItem" },
      ],
      menuInflater: [
        " ",
        "Menu get menu from file %m.menu",
        "getMenuInflater().inflate(R.menu.%s, menu);",
      ],
      menuAddItem: [" ", "Menu add id %d title %s", "menu.add(0, %s, 0, %s);"],
      menuAddMenuItem: [
        " ",
        "%m.menuitem add id %d title %s icon %m.resource showAsAction %m.menuaction",
        lines(
          "MenuItem %1$s = menu.add(Menu.NONE, %2$s, Menu.NONE, %3$s);",
          "%1$s.setIcon(R.drawable.%4$s);",
          "%s.setShowAsAction(MenuItem.%5$s);",
        ),
      ],
      menuAddSubmenu: [
        "c",
        "Menu add %m.submenu title %s;",
        lines("SubMenu %s = menu.addSubMenu(%s);", "%s"),
      ],
      submenuAddItem: [" ", "%m.submenu add id %d title %s", "%s.add(0, %s, 0, %s);"],
      bottomMenuAddItem: [
        " ",
        "%m.bottomnavigation add item id %d title %s icon %m.resource",
        "%s.getMenu().add(0, %s, 0, %s).setIcon(R.drawable.%s);",
      ],

      // The floating action button
      fabIcon: [" ", "FAB set icon %m.resource", ""],
      fabSize: [" ", "FAB setSize %m.fabsize", ""],
      fabVisibility: [" ", "FAB setVisibility %m.fabvisible", ""],

      // CardView and SwipeRefreshLayout
      setCardBackgroundColor: [
        " ",
        "%m.cardview setCardBackgroundColor %m.color",
        "%s.setCardBackgroundColor(%s);",
      ],
      setCardRadius: [" ", "%m.cardview setCornerRadius %d", "%s.setRadius((float)%s);"],
      setCardElevation: [" ", "%m.cardview setCardElevation %d", "%s.setCardElevation((float)%s);"],
      setPreventCornerOverlap: [
        " ",
        "%m.cardview setPreventCornerOverlap %b",
        "%s.setPreventCornerOverlap(%s);",
      ],
      setUseCompatPadding: [
        " ",
        "%m.cardview setUseCompatPadding %b",
        "%s.setUseCompatPadding(%s);",
      ],
      onSwipeRefreshLayout: [
        "c",
        "When %m.swiperefreshlayout refreshed",
        lines(
          "%s.setOnRefreshListener(new SwipeRefreshLayout.OnRefreshListener() {",
          "@Override",
          "public void onRefresh() {",
          "%s",
          "}",
          "});",
        ),
      ],
      setRefreshing: [" ", "%m.swiperefreshlayout setRefreshing %b", "%s.setRefreshing(%s);"],

      // VideoView, WebView and YoutubePlayer
      webviewGetProgress: ["d", "%m.webview getProgress", "%1$s.getProgress()"],
      videoviewSetVideoUri: [" ", "%m.videoview setVideoUri %s", "%s.setVideoURI(Uri.parse(%s));"],
      videoviewStart: [" ", "%m.videoview start", "%s.start();"],
      videoviewPause: [" ", "%m.videoview pause", "%s.pause();"],
      videoviewStop: [" ", "%m.videoview stopPlayback", "%s.stopPlayback();"],
      videoviewIsPlaying: ["b", "%m.videoview isPlaying", "%s.isPlaying()"],
      videoviewCanPause: ["b", "%m.videoview canPause", "%s.canPause()"],
      videoviewCanSeekForward: ["b", "%m.videoview canSeekForward", "%s.canSeekForward()"],
      videoviewCanSeekBackward: ["b", "%m.videoview canSeekBackward", "%s.canSeekBackward()"],
      videoviewGetDuration: ["d", "%m.videoview getDuration", "%s.getDuration()"],
      videoviewGetCurrentPosition: [
        "d",
        "%m.videoview getCurrentPosition",
        "%s.getCurrentPosition()",
      ],
      YTPVLifecycle: [" ", "%m.youtubeview getLifecycle", "getLifecycle().addObserver(%1$s);"],
      YTPVSetListener: [
        "c",
        "%m.youtubeview addYouTubePlayerListener VideoID %s",
        youTubeListener("cueVideo"),
      ],
      YTPVSetListenerAutoplay: [
        "c",
        "%m.youtubeview addYouTubePlayerListener VideoID %s autoplay",
        youTubeListener("loadVideo"),
      ],

      // LottieAnimation
      lottieSetAnimationFromAsset: [
        " ",
        "%m.lottie setAnimationFromAsset %s",
        "%s.setAnimation(%s);",
      ],
      lottieSetAnimationFromJson: [
        " ",
        "%m.lottie setAnimationFromJson %s",
        "%s.setAnimationFromJson(%s);",
      ],
      lottieSetAnimationFromUrl: [
        " ",
        "%m.lottie setAnimationFromUrl %s",
        "%s.setAnimationFromUrl(%s);",
      ],
      lottieSetRepeatCount: [" ", "%m.lottie setRepeatCount %d", "%s.setRepeatCount((int)%s);"],
      lottieSetSpeed: [" ", "%m.lottie setSpeed %d", "%s.setSpeed((float)%s);"],

      // AdView and SignInButton
      signInButtonSetColorScheme: [
        " ",
        "%m.signinbutton setColorScheme %m.SignButtonColor",
        "%1$s.setColorScheme(SignInButton.%2$s);",
      ],
      signInButtonSetSize: [
        " ",
        "%m.signinbutton setSize %m.SignButtonSize",
        "%1$s.setSize(SignInButton.%2$s);",
      ],
      bannerAdViewLoadAd: [
        " ",
        "%m.adview load",
        lines(
          "{",
          "AdRequest adRequest = new AdRequest.Builder().build();",
          "%1$s.loadAd(adRequest);",
          "}",
        ),
      ],

      // BadgeView, WaveSideBar and BubbleLayout
      getBadgeCount: ["d", "%m.badgeview getBadgeCount", "%s.getBadgeCount();"],
      setBadgeNumber: [" ", "%m.badgeview setBadgeNumber %d", "%s.setBadgeCount(%s);"],
      setBadgeString: [" ", "%m.badgeview setBadgeString %s", "%s.setBadgeCount(%s);"],
      setBadgeBackground: [
        " ",
        "%m.badgeview setBadgeBackground %m.color",
        "%s.setBadgeBackground(%s);",
      ],
      setBadgeTextColor: [" ", "%m.badgeview setBadgeTextColor %m.color", "%s.setTextColor(%s);"],
      setBadgeTextSize: [" ", "%m.badgeview setBadgeTextSize %d", "%s.setTextSize((int)%s);"],
      setCustomLetter: [
        " ",
        "%m.sidebar setCustomLetter String[] %s.inputOnly",
        "%s.setCustomLetter(new String[]%s);",
      ],
      setBubbleColor: [
        " ",
        "BubbleLayout %m.view setBubbleColor %m.color",
        "%s.setBubbleColor(%s);",
      ],
      setBubbleStrokeColor: [
        " ",
        "BubbleLayout %m.view setStrokeColor %m.color",
        "%s.setStrokeColor(%s);",
      ],
      setBubbleStrokeWidth: [
        " ",
        "BubbleLayout %m.view setStrokeWidth %d",
        "%s.setStrokeWidth((float)%s);",
      ],
      setBubbleCornerRadius: [
        " ",
        "BubbleLayout %m.view setCornerRadius %d",
        "%s.setCornersRadius((float)%s);",
      ],
      setBubbleArrowHeight: [
        " ",
        "BubbleLayout %m.view setArrowHeight %d",
        "%s.setArrowHeight((float)%s);",
      ],
      setBubbleArrowWidth: [
        " ",
        "BubbleLayout %m.view setArrowWidth %d",
        "%s.setArrowWidth((float)%s);",
      ],
      setBubbleArrowPosition: [
        " ",
        "BubbleLayout %m.view setArrowPosition %d",
        "%s.setArrowPosition((float)%s);",
      ],

      // CodeView, OTPView and PatternLockView
      otpViewSetFieldCount: [" ", "%m.otpview setFieldCount %d", "%1$s.setFieldCount(%2$s);"],
      otpViewSetOTPText: [" ", "%m.otpview setOTPText %s", "%1$s.setOTPText(%2$s);"],
      otpViewGetOTPText: ["s", "%m.otpview getOTPText", "%1$s.getOTPText()"],
      otpViewSetOTPListener: [
        "c",
        "%m.otpview onOTPEntered -> _otp",
        lines(
          "%1$s.setOTPListener(new OTPListener() {",
          "public void onOTPEntered(String _otp) {",
          "%2$s",
          "}",
          "});",
        ),
      ],
      codeviewSetCode: [" ", "%m.codeview setCode %s", "%s.setCode(%s);"],
      codeviewSetTheme: [" ", "%m.codeview setTheme %m.cv_theme", "%s.setTheme(Theme.%s);"],
      codeviewSetLanguage: [
        " ",
        "%m.codeview setLanguage %m.cv_language",
        "%s.setLanguage(Language.%s);",
      ],
      codeviewApply: [" ", "%m.codeview apply", "%s.apply();"],
      patternToString: [
        "s",
        "%m.patternview getPattern from %m.listStr to String ",
        "PatternLockUtils.patternToString(%s, %s)",
      ],
      patternToMD5: [
        "s",
        "%m.patternview getPattern from %m.listStr to MD5",
        "PatternLockUtils.patternToMD5(%s, %s)",
      ],
      patternToSha1: [
        "s",
        "%m.patternview getPattern from %m.listStr to SHA1",
        "PatternLockUtils.patternToSha1(%s, %s)",
      ],
      patternSetDotCount: [" ", "%m.patternview setDotCount %d ", "%s.setDotCount((int)%s);"],
      patternSetNormalStateColor: [
        " ",
        "%m.patternview setNormalStateColor %m.color",
        "%s.setNormalStateColor(%s);",
      ],
      patternSetCorrectStateColor: [
        " ",
        "%m.patternview setCorrectStateColor %m.color",
        "%s.setCorrectStateColor(%s);",
      ],
      patternSetWrongStateColor: [
        " ",
        "%m.patternview setWrongStateColor %m.color",
        "%s.setWrongStateColor(%s);",
      ],
      patternSetViewMode: [
        " ",
        "%m.patternview setViewMode %m.patternviewmode",
        "%s.setViewMode(PatternLockView.PatternViewMode.%s);",
      ],
      patternLockClear: [" ", "%m.patternview clearPattern", "%s.clearPattern();"],
    },
  },
  {
    // Components, and what an activity can do.
    color: "#2ca5e2",
    blocks: {
      // Activity
      intentHasExtra: ["b", "Activity hasExtra key %s", "getIntent().hasExtra(%s)"],
      imageCrop: [
        " ",
        "CropImageView fromFilePath %s RequestCode %d",
        "SketchwareUtil.CropImage(this, %s, (int) %s);",
      ],
      isConnected: ["b", "isConnected", "SketchwareUtil.isConnected(getApplicationContext())"],
      LightStatusBar: [
        " ",
        "LightStatusBar",
        lines(
          "getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR);",
          "getWindow().setStatusBarColor(0xFFFFFFFF);",
        ),
      ],
      hideKeyboard: [" ", "Hide keyboard", "SketchwareUtil.hideKeyboard(getApplicationContext());"],
      showKeyboard: [" ", "Show keyboard", "SketchwareUtil.showKeyboard(getApplicationContext());"],
      startService: [
        " ",
        "startService %m.activity",
        "startService(new Intent(getApplicationContext(), %s.class));",
      ],
      stopService: [
        " ",
        "stopService %m.activity",
        "stopService(new Intent(getApplicationContext(), %s.class));",
      ],
      sendBroadcast: [" ", "sendBroadcast %s", "sendBroadcast(%s);"],
      finishAffinity: ["f", "Finish Affinity", "finishAffinity();"],
      changeStatebarColour: [
        " ",
        "%m.activity set statebar color %m.color",
        lines(
          "if (Build.VERSION.SDK_INT > Build.VERSION_CODES.KITKAT) {",
          "final Window window = %s.this.getWindow();",
          "window.clearFlags(WindowManager.LayoutParams.FLAG_TRANSLUCENT_STATUS);",
          "window.addFlags(WindowManager.LayoutParams.FLAG_DRAWS_SYSTEM_BAR_BACKGROUNDS);",
          "window.setStatusBarColor(%s);",
          "}",
        ),
      ],

      // Components
      intentSetType: [" ", "%m.intent setType %s", "%s.setType(%s);"],
      intentRemoveExtra: [" ", "%m.intent removeExtra key %s", "%s.removeExtra(%s);"],
      fileContainsData: ["b", "%m.file contains %s", "%1$s.contains(%2$s)"],
      rewardedVideoAdLoad: [
        " ",
        "%m.videoad load in %m.activity",
        "RewardedAd.load(%2$s.this, _reward_ad_unit_id, new AdRequest.Builder().build(), _%1$s_rewarded_ad_load_callback);",
      ],
      rewardedVideoAdShow: [
        " ",
        "%m.videoad show in %m.activity",
        "%1s.show(%2$s.this, _%1$s_on_user_earned_reward_listener);",
      ],
      datePickerDialogShow: [
        " ",
        "DatePickerDialog show",
        lines(
          "DialogFragment datePicker = new DatePickerFragment();",
          'datePicker.show(getSupportFragmentManager(), "datePicker");',
        ),
      ],
      timePickerDialogShow: [" ", "%m.timepickerdialog show", "%s.show();"],
      progressdialogSetTitle: [" ", "%m.progressdialog setTitle %s", "%s.setTitle(%s);"],
      progressdialogSetMessage: [" ", "%m.progressdialog setMessage %s", "%s.setMessage(%s);"],
      progressdialogSetMax: [" ", "%m.progressdialog setMax %d", "%s.setMax((int)%s);"],
      progressdialogSetProgress: [
        " ",
        "%m.progressdialog setProgress %d",
        "%s.setProgress((int)%s);",
      ],
      progressdialogSetCancelable: [
        " ",
        "%m.progressdialog setCancelable %b",
        "%s.setCancelable(%s);",
      ],
      progressdialogSetCanceled: [
        " ",
        "%m.progressdialog setCanceledOnTouchOutside %b",
        "%s.setCanceledOnTouchOutside(%s);",
      ],
      progressdialogSetStyle: [
        " ",
        "%m.progressdialog setProgressStyle %m.styleprogress",
        "%s.setProgressStyle(ProgressDialog.%s);",
      ],
      progressdialogDismiss: [" ", "%m.progressdialog dismiss", "%s.dismiss();"],
      progressdialogShow: [" ", "%m.progressdialog show", "%s.show();"],
      startActivityWithChooser: [
        " ",
        "StartActivity %m.intent with Chooser %s",
        "startActivity(Intent.createChooser(%s, %s));",
      ],
      launchApp: [
        " ",
        "%m.intent set app package %s",
        "%s = getPackageManager().getLaunchIntentForPackage(%s);",
      ],
      "Dialog SetIcon": [" ", "%m.dialog setIcon %m.resource_bg", "%s.setIcon(R.drawable.%s);"],
    },
  },
  {
    color: "#29a7e4",
    blocks: {
      progressdialogCreate: [
        " ",
        "%m.progressdialog Create in %m.activity",
        "%s = new ProgressDialog(%s.this);",
      ],
      AsyncTaskExecute: [" ", "%m.asynctask execute message %s", "new %s().execute(%s);"],
      AsyncTaskPublishProgress: [" ", "publish progress %d", "publishProgress((int)%s);"],
      progressdialogSetCanceledOutside: [
        " ",
        "%m.progressdialog setCancelableWhenTouchOutside %b",
        "%s.setCanceledOnTouchOutside(%s);",
      ],
    },
  },
  {
    color: "#2aa4e2",
    blocks: {
      interstitialAdLoad: [
        " ",
        "%m.interstitialad load in %m.activity",
        lines(
          "{",
          "AdRequest adRequest = new AdRequest.Builder().build();",
          "InterstitialAd.load(%2$s.this, _ad_unit_id, adRequest, _%1$s_interstitial_ad_load_callback);",
          "}",
        ),
      ],
      interstitialAdShow: [
        " ",
        "%m.interstitialad show ad in %m.activity",
        lines(
          "if (%1$s != null) {",
          "%1$s.show(%2$s.this);",
          "} else {",
          'SketchwareUtil.showMessage(getApplicationContext(), "Error: InterstitialAd %1$s hasn\'t been loaded yet!");',
          "}",
        ),
      ],
      interstitialAdIsLoaded: ["b", "%m.interstitialad is loaded", "%1$s != null"],
      interstitialAdRegisterFullScreenContentCallback: [
        " ",
        "%m.interstitialad register fullscreen content callbacks (This Block isn't needed anymore, please remove it)",
        "",
      ],
      rewardedAdRegisterFullScreenContentCallback: [
        " ",
        "%m.videoad register fullscreen content callbacks (This Block isn't needed anymore, please remove it)",
        "",
      ],
    },
  },
  {
    // Texts from `strings.xml`.
    color: "#7c83db",
    blocks: {
      getResString: ["s", "get String from %m.ResString", "getString(%s)"],
    },
  },
  {
    // Toasts with their own colors.
    color: "#8a55d7",
    blocks: {
      customToast: [
        " ",
        "CustomToast %s textColor %m.color textSize %d bgColor %m.color cornerRadius %d gravity %m.gravity_t",
        "SketchwareUtil.CustomToast(getApplicationContext(), %s, %s, %s, %s, %s, SketchwareUtil.%s);",
      ],
      customToastWithIcon: [
        " ",
        "CustomToastWithIcon %s textColor %m.color textSize %d bgColor %m.color cornerRadius %d gravity %m.gravity_t Icon %m.resource",
        "SketchwareUtil.CustomToastWithIcon(getApplicationContext(), %s, %s, %s, %s, %s, SketchwareUtil.%s, R.drawable.%s);",
      ],
    },
  },
  {
    // Commands for the generated files. They add a permission, a variable or their own lines of code.
    color: "#493f5a",
    blocks: {
      addPermission: [" ", "Permission Command Block: add %m.Permission", ""],
      removePermission: [" ", "Permission Command Block: remove %m.Permission", ""],
      addCustomVariable: [" ", "Custom Variable Block: add variable %s", ""],
      addInitializer: [" ", "Initializer Block: add initializer %s", ""],
      CommandBlockJava: [
        "c",
        "Java Command Block: reference %s distance %d frontend %d backend %d command %m.Command",
        lines(
          "/*-JX4UA2y_f1OckjjvxWI.bQwRei-sLEsBmds7ArsRfi0xSFEP3Php97kjdMCs5ed",
          ">[%1$s]",
          ">%2$s",
          ">%3$s",
          ">%4$s",
          ">%5$s",
          "%6$s",
          "BpWI8U4flOpx8Ke66QTlZYBA_NEusQ7BN-D0wvZs7ArsRfi0.EP3Php97kjdMCs*/",
        ),
      ],
      CommandBlockXML: [
        "c",
        "XML Command Block: reference %s distance %d frontend %d backend %d command %m.Command xml name %s.inputOnly",
        lines(
          "/*AXAVajPNTpbJjsz-NGVTp08YDzfI-04kA7ZsuCl4GHqTQQiuWL45sV6Vf4gwK",
          ">[%1$s]",
          ">%2$s",
          ">%3$s",
          ">%4$s",
          ">%5$s",
          ">%6$s",
          "%7$s",
          "Ui5_PNTJb21WO6OuGwQ3psk3su1LIvyXo_OAol-kVQBC5jtN_DcPLaRCJ0yXp*/",
        ),
      ],
    },
  },
];
