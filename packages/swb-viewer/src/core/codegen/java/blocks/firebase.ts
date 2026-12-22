/** Firebase: the database, accounts and stored files. */
import { lines, unlessEmpty, type BlockCodeTable } from "./block-code";

const CURRENT_USER = "FirebaseAuth.getInstance().getCurrentUser()";

export const FIREBASE_BLOCKS: BlockCodeTable = {
  firebaseAdd: ([database, key, map]) => `${database}.child(${key}).updateChildren(${map});`,
  firebasePush: ([database, map]) => `${database}.push().updateChildren(${map});`,
  firebaseGetPushKey: ([database]) => `${database}.push().getKey()`,
  firebaseDelete: ([database, key]) => `${database}.child(${key}).removeValue();`,
  firebaseGetChildren: ([database, list], { inside }) =>
    lines(
      `${database}.addListenerForSingleValueEvent(new ValueEventListener() {`,
      "@Override",
      "public void onDataChange(DataSnapshot _dataSnapshot) {",
      `${list} = new ArrayList<>();`,
      "try {",
      "GenericTypeIndicator<HashMap<String, Object>> _ind = new GenericTypeIndicator<HashMap<String, Object>>() {};",
      "for (DataSnapshot _data : _dataSnapshot.getChildren()) {",
      "HashMap<String, Object> _map = _data.getValue(_ind);",
      `${list}.add(_map);`,
      "}",
      "} catch (Exception _e) {",
      "_e.printStackTrace();",
      "}",
      inside,
      "}",
      "@Override",
      "public void onCancelled(DatabaseError _databaseError) {",
      "}",
      "});",
    ),
  firebaseStartListen: ([database]) =>
    `${database}.addChildEventListener(_${database}_child_listener);`,
  firebaseStopListen: ([database]) =>
    `${database}.removeEventListener(_${database}_child_listener);`,

  firebaseauthCreateUser: ([auth, email, password], { scope }) =>
    unlessEmpty(
      [email, password],
      `${auth}.createUserWithEmailAndPassword(${email}, ${password}).addOnCompleteListener(${scope.className}.this, _${auth}_create_user_listener);`,
    ),
  firebaseauthSignInUser: ([auth, email, password], { scope }) =>
    unlessEmpty(
      [email, password],
      `${auth}.signInWithEmailAndPassword(${email}, ${password}).addOnCompleteListener(${scope.className}.this, _${auth}_sign_in_listener);`,
    ),
  firebaseauthSignInAnonymously: ([auth], { scope }) =>
    `${auth}.signInAnonymously().addOnCompleteListener(${scope.className}.this, _${auth}_sign_in_listener);`,
  firebaseauthIsLoggedIn: `(${CURRENT_USER} != null)`,
  firebaseauthGetCurrentUser: `(${CURRENT_USER} != null ? ${CURRENT_USER}.getEmail() : "")`,
  firebaseauthGetUid: `(${CURRENT_USER} != null ? ${CURRENT_USER}.getUid() : "")`,
  firebaseauthResetPassword: ([auth, email]) =>
    unlessEmpty(
      [email],
      `${auth}.sendPasswordResetEmail(${email}).addOnCompleteListener(_${auth}_reset_password_listener);`,
    ),
  firebaseauthSignOutUser: "FirebaseAuth.getInstance().signOut();",

  firebasestorageUploadFile: ([storage, path, name]) =>
    unlessEmpty(
      [path, name],
      lines(
        `${storage}.child(${name}).putFile(Uri.fromFile(new File(${path}))).addOnFailureListener(_${storage}_failure_listener).addOnProgressListener(_${storage}_upload_progress_listener).continueWithTask(new Continuation<UploadTask.TaskSnapshot, Task<Uri>>() {`,
        "@Override",
        "public Task<Uri> then(Task<UploadTask.TaskSnapshot> task) throws Exception {",
        `return ${storage}.child(${name}).getDownloadUrl();`,
        `}}).addOnCompleteListener(_${storage}_upload_success_listener);`,
      ),
    ),
  firebasestorageDownloadFile: ([storage, address, path]) =>
    unlessEmpty(
      [address, path],
      `_firebase_storage.getReferenceFromUrl(${address}).getFile(new File(${path})).addOnSuccessListener(_${storage}_download_success_listener).addOnFailureListener(_${storage}_failure_listener).addOnProgressListener(_${storage}_download_progress_listener);`,
    ),
  firebasestorageDelete: ([storage, address]) =>
    unlessEmpty(
      [address],
      `_firebase_storage.getReferenceFromUrl(${address}).delete().addOnSuccessListener(_${storage}_delete_success_listener).addOnFailureListener(_${storage}_failure_listener);`,
    ),
};
