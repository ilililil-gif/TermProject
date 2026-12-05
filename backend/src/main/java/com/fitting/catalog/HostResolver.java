package com.fitting.catalog;

import java.net.InetAddress;
import java.net.UnknownHostException;

/** Seam for DNS so tests do not need a network. */
@FunctionalInterface
public interface HostResolver {

	InetAddress[] resolve(String host) throws UnknownHostException;

	HostResolver SYSTEM = InetAddress::getAllByName;
}
