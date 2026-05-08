// ============================================================
// A-Maze Algorithms — Crow Web Framework Backend
// Algorithms : BFS · DFS · A* · Dijkstra · Greedy Best-First
// Features   : 8-dir movement · chrono timing · CORS · nodes_explored
// Grid       : 12 × 12
// ============================================================

#include <iostream>
#include "crow_all.h"       // Crow single-header web framework
#include <vector>
#include <queue>
#include <chrono>           // Execution-time measurement
#include <functional>       // std::function (instrumented DFS)
#include <climits>          // INT_MAX
using namespace std;

// ─── Shared Data Structures ─────────────────────────────────────
struct Point { int x, y; };

// ─── 8-Directional Movement (Cardinal + Diagonal) ───────────────
// Index:  0      1      2      3       4       5       6       7
//         Right  Left   Down   Up   DR     DL     UR     UL
int dx[] = { 0,    0,    1,   -1,    1,    1,   -1,   -1 };
int dy[] = { 1,   -1,    0,    0,    1,   -1,    1,   -1 };

// ─── Manhattan Distance Heuristic ───────────────────────────────
inline int manhattan(int x, int y, int ex, int ey)
{
    return abs(x - ex) + abs(y - ey);
}

// ─── CORS Helper: JSON response ─────────────────────────────────
crow::response make_cors_response(crow::json::wvalue& body, int status = 200)
{
    crow::response res(status, body);
    res.add_header("Access-Control-Allow-Origin",  "*");
    res.add_header("Access-Control-Allow-Methods", "POST, GET, OPTIONS");
    res.add_header("Access-Control-Allow-Headers", "Content-Type");
    res.add_header("Content-Type",                 "application/json");
    return res;
}

// ─── CORS Helper: Error response (no body) ──────────────────────
crow::response make_cors_error(int status)
{
    crow::response res(status);
    res.add_header("Access-Control-Allow-Origin",  "*");
    res.add_header("Access-Control-Allow-Methods", "POST, GET, OPTIONS");
    res.add_header("Access-Control-Allow-Headers", "Content-Type");
    return res;
}

// ─── CORS Preflight lambda (reusable) ───────────────────────────
auto corsPreflightHandler = []() {
    crow::response res(204);
    res.add_header("Access-Control-Allow-Origin",  "*");
    res.add_header("Access-Control-Allow-Methods", "POST, OPTIONS");
    res.add_header("Access-Control-Allow-Headers", "Content-Type");
    return res;
};

// ─── JSON Parse Helper ───────────────────────────────────────────
bool parseMazeRequest(const crow::json::rvalue& json_data,
                      vector<vector<int>>& maze,
                      Point& start, Point& end)
{
    if (!json_data) return false;
    try {
        start.x = json_data["start"]["x"].i();
        start.y = json_data["start"]["y"].i();
        end.x   = json_data["end"]["x"].i();
        end.y   = json_data["end"]["y"].i();
        maze.assign(12, vector<int>(12));
        for (int i = 0; i < 12; i++)
            for (int j = 0; j < 12; j++)
                maze[i][j] = json_data["maze"][i][j].i();
    } catch (...) { return false; }
    return true;
}

// ════════════════════════════════════════════════════════════════
// ALGORITHM IMPLEMENTATIONS
// ════════════════════════════════════════════════════════════════

// ── 1. BFS ── (core logic preserved — DO NOT MODIFY) ────────────
// Returns { steps, nodes_explored, exec_us }
struct AlgoResult { int steps; int nodes; long long exec_us; int peak_mem; };

AlgoResult runBFS(vector<vector<int>>& maze, Point start, Point end)
{
    int rows = maze.size(), cols = maze[0].size();
    auto t0 = chrono::high_resolution_clock::now();

    queue<pair<Point, int>> q;
    q.push({start, 0});
    vector<vector<bool>> visited(rows, vector<bool>(cols, false));
    visited[start.x][start.y] = true;

    int result = -1, nodes = 0, peakQ = 0;

    while (!q.empty()) {
        if ((int)q.size() > peakQ) peakQ = q.size();
        Point curr = q.front().first;
        int dist   = q.front().second;
        q.pop();
        nodes++;

        if (curr.x == end.x && curr.y == end.y) { result = dist; break; }

        for (int i = 0; i < 8; i++) {                      // 8-directional
            int nx = curr.x + dx[i], ny = curr.y + dy[i];
            if (nx >= 0 && nx < rows && ny >= 0 && ny < cols
                && maze[nx][ny] == 0 && !visited[nx][ny]) {
                visited[nx][ny] = true;
                q.push({{nx, ny}, dist + 1});
            }
        }
    }
    auto t1 = chrono::high_resolution_clock::now();
    return { result, nodes,
             chrono::duration_cast<chrono::microseconds>(t1 - t0).count(),
             peakQ };
}

// ── 2. DFS ── (core logic preserved — DO NOT MODIFY) ────────────
AlgoResult runDFS(vector<vector<int>>& maze, Point start, Point end)
{
    int rows = maze.size(), cols = maze[0].size();
    auto t0 = chrono::high_resolution_clock::now();

    vector<vector<bool>> visited(rows, vector<bool>(cols, false));
    int steps = 0, nodes = 0, depth = 0, peakDepth = 0;

    function<bool(int, int)> dfs = [&](int x, int y) -> bool {
        if (x < 0 || x >= rows || y < 0 || y >= cols
            || maze[x][y] == 1 || visited[x][y]) return false;

        visited[x][y] = true;
        steps++; nodes++;
        depth++;
        if (depth > peakDepth) peakDepth = depth;

        if (x == end.x && y == end.y) return true;

        for (int i = 0; i < 4; i++)            // 4-dir to preserve original behaviour
            if (dfs(x + dx[i], y + dy[i])) return true;

        depth--;
        return false;
    };

    int result = dfs(start.x, start.y) ? steps : -1;
    auto t1 = chrono::high_resolution_clock::now();
    return { result, nodes,
             chrono::duration_cast<chrono::microseconds>(t1 - t0).count(),
             peakDepth };
}

// ── 3. A* ── (Manhattan heuristic, 8-directional) ───────────────
// f(n) = g(n) + h(n)   — min-heap on f
AlgoResult runAStar(vector<vector<int>>& maze, Point start, Point end)
{
    int rows = maze.size(), cols = maze[0].size();
    auto t0 = chrono::high_resolution_clock::now();

    // (f, g, x, y)
    using State = tuple<int, int, int, int>;
    priority_queue<State, vector<State>, greater<State>> open;
    vector<vector<int>> g(rows, vector<int>(cols, INT_MAX));
    g[start.x][start.y] = 0;
    open.push({ manhattan(start.x, start.y, end.x, end.y), 0, start.x, start.y });

    int nodes = 0, peakOpen = 0, result = -1;

    while (!open.empty()) {
        if ((int)open.size() > peakOpen) peakOpen = open.size();
        auto [f, gc, x, y] = open.top(); open.pop();
        nodes++;

        if (gc > g[x][y]) continue;             // stale entry
        if (x == end.x && y == end.y) { result = gc; break; }

        for (int i = 0; i < 8; i++) {
            int nx = x + dx[i], ny = y + dy[i];
            if (nx < 0 || nx >= rows || ny < 0 || ny >= cols) continue;
            if (maze[nx][ny] == 1) continue;
            int ng = gc + 1;
            if (ng < g[nx][ny]) {
                g[nx][ny] = ng;
                open.push({ ng + manhattan(nx, ny, end.x, end.y), ng, nx, ny });
            }
        }
    }
    auto t1 = chrono::high_resolution_clock::now();
    return { result, nodes,
             chrono::duration_cast<chrono::microseconds>(t1 - t0).count(),
             peakOpen };
}

// ── 4. Dijkstra ── (uniform-cost, 8-directional) ─────────────────
// Equivalent to A* with h=0; guaranteed optimal on uniform-cost grids.
AlgoResult runDijkstra(vector<vector<int>>& maze, Point start, Point end)
{
    int rows = maze.size(), cols = maze[0].size();
    auto t0 = chrono::high_resolution_clock::now();

    // (dist, x, y)
    using State = tuple<int, int, int>;
    priority_queue<State, vector<State>, greater<State>> pq;
    vector<vector<int>> dist(rows, vector<int>(cols, INT_MAX));
    dist[start.x][start.y] = 0;
    pq.push({ 0, start.x, start.y });

    int nodes = 0, peakPQ = 0, result = -1;

    while (!pq.empty()) {
        if ((int)pq.size() > peakPQ) peakPQ = pq.size();
        auto [d, x, y] = pq.top(); pq.pop();
        nodes++;

        if (d > dist[x][y]) continue;
        if (x == end.x && y == end.y) { result = d; break; }

        for (int i = 0; i < 8; i++) {
            int nx = x + dx[i], ny = y + dy[i];
            if (nx < 0 || nx >= rows || ny < 0 || ny >= cols) continue;
            if (maze[nx][ny] == 1) continue;
            int nd = d + 1;
            if (nd < dist[nx][ny]) {
                dist[nx][ny] = nd;
                pq.push({ nd, nx, ny });
            }
        }
    }
    auto t1 = chrono::high_resolution_clock::now();
    return { result, nodes,
             chrono::duration_cast<chrono::microseconds>(t1 - t0).count(),
             peakPQ };
}

// ── 5. Greedy Best-First Search ── (heuristic-only, 8-directional) ─
// Expands the node that looks closest to the goal (h only, no g).
// Fast but NOT guaranteed optimal.
AlgoResult runGreedy(vector<vector<int>>& maze, Point start, Point end)
{
    int rows = maze.size(), cols = maze[0].size();
    auto t0 = chrono::high_resolution_clock::now();

    // (h, x, y)
    using State = tuple<int, int, int>;
    priority_queue<State, vector<State>, greater<State>> pq;
    vector<vector<bool>> visited(rows, vector<bool>(cols, false));
    pq.push({ manhattan(start.x, start.y, end.x, end.y), start.x, start.y });
    visited[start.x][start.y] = true;

    // Track path length via a cost grid (like BFS but greedy ordering)
    vector<vector<int>> cost(rows, vector<int>(cols, INT_MAX));
    cost[start.x][start.y] = 0;

    int nodes = 0, peakPQ = 0, result = -1;

    while (!pq.empty()) {
        if ((int)pq.size() > peakPQ) peakPQ = pq.size();
        auto [h, x, y] = pq.top(); pq.pop();
        nodes++;

        if (x == end.x && y == end.y) { result = cost[x][y]; break; }

        for (int i = 0; i < 8; i++) {
            int nx = x + dx[i], ny = y + dy[i];
            if (nx < 0 || nx >= rows || ny < 0 || ny >= cols) continue;
            if (maze[nx][ny] == 1 || visited[nx][ny]) continue;
            visited[nx][ny] = true;
            cost[nx][ny] = cost[x][y] + 1;
            pq.push({ manhattan(nx, ny, end.x, end.y), nx, ny });
        }
    }
    auto t1 = chrono::high_resolution_clock::now();
    return { result, nodes,
             chrono::duration_cast<chrono::microseconds>(t1 - t0).count(),
             peakPQ };
}

// ─── Build JSON response from AlgoResult ────────────────────────
crow::response buildResponse(const char* name, AlgoResult& r)
{
    crow::json::wvalue res;
    res["algorithm"]      = name;
    res["steps"]          = r.steps;
    res["nodes_explored"] = r.nodes;
    res["execution_time"] = r.exec_us;   // microseconds
    res["memory_usage"]   = r.peak_mem;  // peak data-structure size
    return make_cors_response(res);
}

// ════════════════════════════════════════════════════════════════
// MAIN  —  Route Registration & Server Start
// ════════════════════════════════════════════════════════════════
int main()
{
    crow::SimpleApp app;

    // ── OPTIONS preflight for every route ───────────────────────
    CROW_ROUTE(app, "/solve_bfs").methods     ("OPTIONS"_method)(corsPreflightHandler);
    CROW_ROUTE(app, "/solve_dfs").methods     ("OPTIONS"_method)(corsPreflightHandler);
    CROW_ROUTE(app, "/solve_astar").methods   ("OPTIONS"_method)(corsPreflightHandler);
    CROW_ROUTE(app, "/solve_dijkstra").methods("OPTIONS"_method)(corsPreflightHandler);
    CROW_ROUTE(app, "/solve_greedy").methods  ("OPTIONS"_method)(corsPreflightHandler);

    // ── /solve_bfs ───────────────────────────────────────────────
    CROW_ROUTE(app, "/solve_bfs").methods("POST"_method)
    ([](const crow::request& req) {
        auto jd = crow::json::load(req.body);
        vector<vector<int>> maze; Point s{}, e{};
        if (!parseMazeRequest(jd, maze, s, e)) return make_cors_error(400);
        auto r = runBFS(maze, s, e);
        return buildResponse("BFS", r);
    });

    // ── /solve_dfs ───────────────────────────────────────────────
    CROW_ROUTE(app, "/solve_dfs").methods("POST"_method)
    ([](const crow::request& req) {
        auto jd = crow::json::load(req.body);
        vector<vector<int>> maze; Point s{}, e{};
        if (!parseMazeRequest(jd, maze, s, e)) return make_cors_error(400);
        auto r = runDFS(maze, s, e);
        return buildResponse("DFS", r);
    });

    // ── /solve_astar ─────────────────────────────────────────────
    CROW_ROUTE(app, "/solve_astar").methods("POST"_method)
    ([](const crow::request& req) {
        auto jd = crow::json::load(req.body);
        vector<vector<int>> maze; Point s{}, e{};
        if (!parseMazeRequest(jd, maze, s, e)) return make_cors_error(400);
        auto r = runAStar(maze, s, e);
        return buildResponse("A*", r);
    });

    // ── /solve_dijkstra ──────────────────────────────────────────
    CROW_ROUTE(app, "/solve_dijkstra").methods("POST"_method)
    ([](const crow::request& req) {
        auto jd = crow::json::load(req.body);
        vector<vector<int>> maze; Point s{}, e{};
        if (!parseMazeRequest(jd, maze, s, e)) return make_cors_error(400);
        auto r = runDijkstra(maze, s, e);
        return buildResponse("Dijkstra", r);
    });

    // ── /solve_greedy ────────────────────────────────────────────
    CROW_ROUTE(app, "/solve_greedy").methods("POST"_method)
    ([](const crow::request& req) {
        auto jd = crow::json::load(req.body);
        vector<vector<int>> maze; Point s{}, e{};
        if (!parseMazeRequest(jd, maze, s, e)) return make_cors_error(400);
        auto r = runGreedy(maze, s, e);
        return buildResponse("Greedy", r);
    });

    // ── Start server (MUST be last) ──────────────────────────────
    app.port(18080).multithreaded().run();
}