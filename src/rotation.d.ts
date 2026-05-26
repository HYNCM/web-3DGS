import type { Vector3 } from './bounds.js';

export type Quaternion = [number, number, number, number];

export declare function degreesToRadians(degrees: number): number;
export declare function normalizeEuler(value?: Vector3, fallback?: Vector3): Vector3;
export declare function normalizeQuaternion(value?: Quaternion, fallback?: Quaternion): Quaternion;
export declare function eulerDegreesToQuaternion(euler: Vector3): Quaternion;
export declare function quaternionToEulerDegrees(quaternion: Quaternion): Vector3;
export declare function getQuaternionYawDegrees(quaternion: Quaternion): number;
export declare function multiplyQuaternions(a: Quaternion, b: Quaternion): Quaternion;
export declare function invertQuaternion(quaternion: Quaternion): Quaternion;
export declare function rotateQuaternionByEuler(quaternion: Quaternion, deltaEuler: Vector3): Quaternion;
export declare function rotateEuler(euler: Vector3, deltaEuler: Vector3): Vector3;
