/** The hardware of the phone, and other apps that bring a file or a picture. */
import type { BlockScope } from "../blocks";
import { lines, type BlockCode, type BlockCodeTable } from "./block-code";

export const DEVICE_BLOCKS: BlockCodeTable = {
  vibratorAction: ([vibrator, duration]) => `${vibrator}.vibrate((long)(${duration}));`,

  filepickerstartpickfiles: startForResult(),
  camerastarttakepicture: startForResult(),

  gyroscopeStartListen: ([gyroscope]) =>
    `${gyroscope}.registerListener(_${gyroscope}_sensor_listener, ${gyroscope}.getDefaultSensor(Sensor.TYPE_GAME_ROTATION_VECTOR), SensorManager.SENSOR_DELAY_NORMAL);`,
  gyroscopeStopListen: ([gyroscope]) =>
    `${gyroscope}.unregisterListener(_${gyroscope}_sensor_listener);`,

  locationManagerRequestLocationUpdates: ([manager, provider, time, distance], { scope }) =>
    ifLocationIsAllowed(
      `${manager}.requestLocationUpdates(LocationManager.${provider}, ${time}, ${distance}, _${manager}_location_listener);`,
      scope,
    ),
  locationManagerRemoveUpdates: ([manager]) =>
    `${manager}.removeUpdates(_${manager}_location_listener);`,

  bluetoothConnectReadyConnection: ([bluetooth, tag]) =>
    `${bluetooth}.readyConnection(${bluetoothListener(bluetooth)}, ${tag});`,
  bluetoothConnectReadyConnectionToUuid: ([bluetooth, uuid, tag]) =>
    `${bluetooth}.readyConnection(${bluetoothListener(bluetooth)}, ${uuid}, ${tag});`,
  bluetoothConnectStartConnection: ([bluetooth, address, tag]) =>
    `${bluetooth}.startConnection(${bluetoothListener(bluetooth)}, ${address}, ${tag});`,
  bluetoothConnectStartConnectionToUuid: ([bluetooth, uuid, address, tag]) =>
    `${bluetooth}.startConnection(${bluetoothListener(bluetooth)}, ${uuid}, ${address}, ${tag});`,
  bluetoothConnectStopConnection: ([bluetooth, tag]) =>
    `${bluetooth}.stopConnection(${bluetoothListener(bluetooth)}, ${tag});`,
  bluetoothConnectSendData: ([bluetooth, data, tag]) =>
    `${bluetooth}.sendData(${bluetoothListener(bluetooth)}, ${data}, ${tag});`,
  bluetoothConnectIsBluetoothEnabled: ([bluetooth]) => `${bluetooth}.isBluetoothEnabled()`,
  bluetoothConnectIsBluetoothActivated: ([bluetooth]) => `${bluetooth}.isBluetoothActivated()`,
  bluetoothConnectActivateBluetooth: ([bluetooth]) => `${bluetooth}.activateBluetooth();`,
  bluetoothConnectGetPairedDevices: ([bluetooth, list]) =>
    `${bluetooth}.getPairedDevices(${list});`,
  bluetoothConnectGetRandomUuid: ([bluetooth]) => `${bluetooth}.getRandomUUID()`,
};

/** Sketchware Pro generates a constant next to the component, which tells the answers apart. */
function startForResult(): BlockCode {
  return ([component]) =>
    `startActivityForResult(${component}, REQ_CD_${component.toUpperCase()});`;
}

function bluetoothListener(bluetooth: string): string {
  return `_${bluetooth}_bluetooth_connection_listener`;
}

/** Runs a statement only when the user allows the app to know where the phone is. */
function ifLocationIsAllowed(statement: string, { facts, className }: BlockScope): string {
  const permission = "Manifest.permission.ACCESS_FINE_LOCATION";
  const isAllowed = "== PackageManager.PERMISSION_GRANTED";
  if (facts.usesAppCompat) {
    return lines(
      `if (ContextCompat.checkSelfPermission(${className}.this, ${permission}) ${isAllowed}) {`,
      statement,
      "}",
    );
  }
  return lines(
    "if (Build.VERSION.SDK_INT >= 23) {",
    `if (checkSelfPermission(${permission}) ${isAllowed}) {`,
    statement,
    "}",
    "}",
    "else {",
    statement,
    "}",
  );
}
