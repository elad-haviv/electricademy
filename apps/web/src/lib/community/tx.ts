import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";
import { type Database, getDb } from "@electricademy/db";

export type Tx = Parameters<Parameters<Database["transaction"]>[0]>[0];
const current = new AsyncLocalStorage<Tx>();
/**
 * The transaction of the action that is running, or the database outside of one. Whatever an action calls asks here:
 * a second connection from inside a transaction can leave all of them waiting for each other.
 */
export const db = (): Database | Tx => current.getStore() ?? getDb();
/** All of an action or none of it: a message is never changed without the line in the log that says so. */
export const atomic = <T>(run: () => Promise<T>): Promise<T> => getDb().transaction((tx) => current.run(tx, run));
/** A step that may fail without ending the action around it. */
export const attempt = <T>(run: () => Promise<T>): Promise<T> => db().transaction((tx) => current.run(tx, run));
