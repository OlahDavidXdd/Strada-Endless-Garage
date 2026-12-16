import Foundation
import Network

/// Serves only the immutable game bundle, never arbitrary files or the internet.
final class LoopbackServer {
    private static let address = "127.0.0.1"
    private static let ports: [UInt16] = [37463, 37464, 37465]
    private static let maxHeader = 16_384
    private let queue = DispatchQueue(label: "org.strada.endless.local-assets")
    private let root: URL
    private var listener: NWListener?
    private var connections: [ObjectIdentifier: NWConnection] = [:]
    private var port: UInt16 = 0

    init(root: URL) { self.root = root.resolvingSymlinksInPath().standardizedFileURL }

    func start(completion: @escaping (Result<URL, Error>) -> Void) {
        queue.async { self.listen(index: 0, completion: completion) }
    }

    private func listen(index: Int, completion: @escaping (Result<URL, Error>) -> Void) {
        guard index < Self.ports.count else {
            DispatchQueue.main.async {
                completion(.failure(NSError(domain: "Strada", code: 1, userInfo: [
                    NSLocalizedDescriptionKey: "The bundled game server could not start."
                ])))
            }
            return
        }

        let candidatePort = Self.ports[index]
        let parameters = NWParameters.tcp
        parameters.requiredInterfaceType = .loopback
        parameters.acceptLocalOnly = true
        do {
            let candidate = try NWListener(using: parameters, on: NWEndpoint.Port(rawValue: candidatePort)!)
            listener = candidate
            candidate.newConnectionHandler = { [weak self] connection in
                self?.accept(connection)
            }
            candidate.stateUpdateHandler = { [weak self, weak candidate] state in
                guard let self, let candidate, self.listener === candidate else { return }
                switch state {
                case .ready:
                    self.port = candidate.port?.rawValue ?? candidatePort
                    let url = URL(string: "http://\(Self.address):\(self.port)/?offline=1")!
                    DispatchQueue.main.async { completion(.success(url)) }
                case .failed:
                    candidate.cancel()
                    self.listener = nil
                    self.listen(index: index + 1, completion: completion)
                default: break
                }
            }
            candidate.start(queue: queue)
            queue.asyncAfter(deadline: .now() + 6) { [weak self, weak candidate] in
                guard let self, let candidate, self.listener === candidate, self.port != candidatePort else { return }
                candidate.cancel()
                self.listener = nil
                self.listen(index: index + 1, completion: completion)
            }
        } catch {
            listen(index: index + 1, completion: completion)
        }
    }

    private func accept(_ connection: NWConnection) {
        let id = ObjectIdentifier(connection)
        guard case let .hostPort(host, _) = connection.endpoint,
              [Self.address, "::1", "::ffff:127.0.0.1"].contains(String(describing: host)),
              connections.count < 64 else {
            connection.cancel()
            return
        }
        connections[id] = connection
        connection.stateUpdateHandler = { [weak self, weak connection] state in
            guard let connection else { return }
            switch state {
            case .failed, .cancelled: self?.close(connection)
            default: break
            }
        }
        connection.start(queue: queue)
        readHeader(Data(), from: connection)
        queue.asyncAfter(deadline: .now() + 30) { [weak self, weak connection] in
            guard let self, let connection, self.connections[id] != nil else { return }
            self.close(connection)
        }
    }

    private func close(_ connection: NWConnection) {
        let id = ObjectIdentifier(connection)
        if connections.removeValue(forKey: id) != nil { connection.cancel() }
    }

    private func readHeader(_ prior: Data, from connection: NWConnection) {
        connection.receive(minimumIncompleteLength: 1, maximumLength: 4096) { [weak self] packet, _, ended, error in
            guard let self else { connection.cancel(); return }
            guard error == nil, let packet else { self.close(connection); return }
            var input = prior
            input.append(packet)

            if let end = input.range(of: Data([13, 10, 13, 10])), end.lowerBound <= Self.maxHeader {
                guard let header = String(data: input.prefix(end.lowerBound), encoding: .utf8) else {
                    self.send(connection, status: "400 Bad Request"); return
                }
                self.respond(connection, header: header)
            } else if input.count >= Self.maxHeader {
                self.send(connection, status: "431 Request Header Fields Too Large")
            } else if ended {
                self.close(connection)
            } else {
                self.readHeader(input, from: connection)
            }
        }
    }

    private func respond(_ connection: NWConnection, header: String) {
        let lines = header.components(separatedBy: "\r\n")
        let request = lines[0].split(separator: " ")
        guard request.count == 3, request[2] == "HTTP/1.1" || request[2] == "HTTP/1.0" else {
            send(connection, status: "400 Bad Request"); return
        }
        let method = request[0]
        guard method == "GET" || method == "HEAD" else {
            send(connection, status: "405 Method Not Allowed", fields: ["Allow: GET, HEAD"]); return
        }
        let headOnly = method == "HEAD"
        var host: String?, range: String?
        for line in lines.dropFirst() {
            let item = line.split(separator: ":", maxSplits: 1, omittingEmptySubsequences: false)
            guard item.count == 2 else { send(connection, status: "400 Bad Request"); return }
            let value = item[1].trimmingCharacters(in: .whitespaces)
            switch item[0].lowercased() {
            case "host":
                guard host == nil else { send(connection, status: "400 Bad Request"); return }
                host = value
            case "range": range = value
            default: break
            }
        }
        guard host == "\(Self.address):\(port)" else { send(connection, status: "403 Forbidden"); return }

        let path = String(request[1].prefix { $0 != "?" })
        guard let file = asset(path),
              let data = try? Data(contentsOf: file, options: .mappedIfSafe) else {
            send(connection, status: "404 Not Found"); return
        }
        let type = Self.contentType[file.pathExtension.lowercased()] ?? "application/octet-stream"
        var fields = ["Content-Type: \(type)", "Accept-Ranges: bytes"]
        if let range {
            guard let span = Self.byteRange(range, size: data.count) else {
                send(connection, status: "416 Range Not Satisfiable", fields: ["Content-Range: bytes */\(data.count)"])
                return
            }
            fields.append("Content-Range: bytes \(span.lowerBound)-\(span.upperBound - 1)/\(data.count)")
            send(connection, status: "206 Partial Content", size: span.count,
                 body: headOnly ? nil : data.subdata(in: span), fields: fields)
        } else {
            send(connection, status: "200 OK", size: data.count, body: headOnly ? nil : data, fields: fields)
        }
    }

    private func asset(_ path: String) -> URL? {
        guard path.hasPrefix("/"), !path.hasPrefix("//") else { return nil }
        let pieces = path == "/" ? ["index.html"] : path.dropFirst().split(separator: "/", omittingEmptySubsequences: false).map(String.init)
        var file = root
        for raw in pieces {
            guard let end = raw.removingPercentEncoding, !end.isEmpty, end != ".", end != "..",
                  !end.contains("/"), !end.contains("\\"), !end.contains("\0") else { return nil }
            file.appendPathComponent(end, isDirectory: false)
        }
        file = file.resolvingSymlinksInPath().standardizedFileURL
        guard file.path.hasPrefix(root.path + "/"),
              (try? file.resourceValues(forKeys: [.isRegularFileKey]).isRegularFile) == true else { return nil }
        return file
    }

    private static func byteRange(_ header: String, size: Int) -> Range<Int>? {
        guard header.hasPrefix("bytes="), size > 0 else { return nil }
        let values = header.dropFirst(6).split(separator: "-", omittingEmptySubsequences: false)
        guard values.count == 2 else { return nil } // Safari asks for a single range.
        if values[0].isEmpty {
            guard let suffix = Int(values[1]), suffix > 0 else { return nil }
            return max(0, size - suffix)..<size
        }
        guard let start = Int(values[0]), start >= 0, start < size else { return nil }
        if values[1].isEmpty { return start..<size }
        guard let end = Int(values[1]), end >= start else { return nil }
        return start..<(min(end, size - 1) + 1)
    }

    private func send(
        _ connection: NWConnection, status: String, size: Int = 0, body: Data? = nil, fields: [String] = []
    ) {
        let headers = [
            "HTTP/1.1 \(status)", "Connection: close", "Content-Length: \(size)",
            "X-Content-Type-Options: nosniff", "Cache-Control: no-store",
            "Content-Security-Policy: default-src 'self'; script-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; media-src 'self' blob: data:; connect-src 'self' blob:; worker-src 'self' blob:; object-src 'none'; frame-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"
        ] + fields
        var output = Data((headers.joined(separator: "\r\n") + "\r\n\r\n").utf8)
        if let body { output.append(body) }
        connection.send(content: output, contentContext: .finalMessage, isComplete: true, completion: .contentProcessed { [weak self] _ in
            self?.close(connection)
        })
    }

    private static let contentType = [
        "html": "text/html; charset=utf-8", "js": "text/javascript; charset=utf-8",
        "mjs": "text/javascript; charset=utf-8", "css": "text/css; charset=utf-8",
        "json": "application/json", "webmanifest": "application/manifest+json",
        "txt": "text/plain; charset=utf-8", "webp": "image/webp", "png": "image/png",
        "svg": "image/svg+xml", "jpg": "image/jpeg", "mp3": "audio/mpeg",
        "wasm": "application/wasm"
    ]
}
