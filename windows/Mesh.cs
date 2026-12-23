// Entekhab nearby mesh for Windows — Author: Omid Dabbaghchi Mokri
// Licence: GNU GPL v3 or later (see LICENSE), author attribution kept.
using System;
using System.Collections.Generic;
using System.Linq;
using System.Runtime.InteropServices.WindowsRuntime;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using Windows.Devices.Bluetooth;
using Windows.Devices.Bluetooth.Advertisement;
using Windows.Devices.Bluetooth.GenericAttributeProfile;
using Windows.Devices.Radios;

namespace Entekhab
{
    /// <summary>
    /// The nearby network over Bluetooth Low Energy on a Windows laptop, the same service and frames as the Android
    /// app (android/MeshService.java), so laptops and phones are one network. On only when the person turns it on in
    /// the chat. The laptop is "seen" (a GATT server that advertises) when its Bluetooth adapter can be a peripheral,
    /// and always "looks" (scans and connects to the phones and laptops it sees). Nothing goes to any server.
    /// </summary>
    sealed class Mesh : MeshCore.IHost, IDisposable
    {
        public static readonly Guid Svc = new Guid("7e1c0001-5a3d-4c8e-9b2f-0e6b1d3a7c41");
        public static readonly Guid Chr = new Guid("7e1c0002-5a3d-4c8e-9b2f-0e6b1d3a7c41");
        const int MaxClients = 5;

        public readonly MeshCore Core;
        public event Action<string> EventIn;
        public event Action StateChanged;
        public bool Running, Peripheral, Central, Hardware = true, RadioOn = true;
        public string Problem = "";

        readonly object gate = new object();
        readonly int nodeId;
        int nextLink = 1;
        GattServiceProvider provider;
        GattLocalCharacteristic local;
        BluetoothLEAdvertisementWatcher watcher;
        Radio radio;
        Timer tick;

        sealed class Peer
        {
            public int Link; public ulong Addr; public string ClientId;
            public BluetoothLEDevice Dev; public GattCharacteristic Ch; public GattSession Session; public GattSubscribedClient Client;
            public int Frame = 20; public bool Ready, Dead, Busy, Again; public byte[] Pending; public int Tries;
        }
        readonly Dictionary<int, Peer> byLink = new Dictionary<int, Peer>();
        readonly Dictionary<ulong, Peer> clients = new Dictionary<ulong, Peer>();
        readonly Dictionary<string, Peer> servers = new Dictionary<string, Peer>();
        readonly Dictionary<ulong, (DateTime seen, int pid)> cand = new Dictionary<ulong, (DateTime, int)>();
        readonly Dictionary<ulong, DateTime> cool = new Dictionary<ulong, DateTime>();

        public Mesh()
        {
            Core = new MeshCore(this);
            var r = new byte[4];
            using (var g = RandomNumberGenerator.Create()) g.GetBytes(r);
            nodeId = ((r[0] & 0x7F) << 24) | (r[1] << 16) | (r[2] << 8) | r[3];
            if (nodeId == 0) nodeId = 1;
        }

        public int Neighbours => Core.LinkCount;

        // ------------------------------------------------------------------- on / off
        public async Task Start()
        {
            if (Running) return;
            Problem = "";
            try
            {
                var ad = await BluetoothAdapter.GetDefaultAsync();
                if (ad == null || !ad.IsLowEnergySupported) { Hardware = false; Problem = "nobt"; Changed(); return; }
                Hardware = true;
                Peripheral = ad.IsPeripheralRoleSupported;
                Central = ad.IsCentralRoleSupported;
                radio = await ad.GetRadioAsync();
                if (radio != null)
                {
                    radio.StateChanged -= OnRadio; radio.StateChanged += OnRadio;
                    RadioOn = radio.State == RadioState.On;
                    if (!RadioOn) { Problem = "btoff"; Changed(); return; }
                }
                if (Peripheral) await StartServer();
                if (Central) StartWatcher();
                Running = provider != null || watcher != null;
                if (!Running) Problem = "fail";
                tick = new Timer(_ => Tick(), null, 1000, 1000);
            }
            catch (Exception) { Problem = "fail"; }
            Changed();
        }

        public void Stop()
        {
            Running = false;
            try { tick?.Dispose(); } catch { }
            tick = null;
            try { if (watcher != null) { watcher.Received -= OnAdv; watcher.Stop(); } } catch { }
            watcher = null;
            try { provider?.StopAdvertising(); } catch { }
            provider = null; local = null;
            List<Peer> all;
            lock (gate) all = byLink.Values.Concat(clients.Values).Concat(servers.Values).Distinct().ToList();
            foreach (var p in all) Drop(p);
            Changed();
        }

        public void Dispose() { Stop(); if (radio != null) radio.StateChanged -= OnRadio; }

        async void OnRadio(Radio r, object _)
        {
            RadioOn = r.State == RadioState.On;
            if (!RadioOn && Running) { Stop(); Problem = "btoff"; Changed(); }
            else if (RadioOn && !Running && Wanted) await Start();
        }

        public bool Wanted;

        // ------------------------------------------------------------------- being seen (they connect to us)
        async Task StartServer()
        {
            try
            {
                var r = await GattServiceProvider.CreateAsync(Svc);
                if (r.Error != BluetoothError.Success) { Peripheral = false; return; }
                var cr = await r.ServiceProvider.Service.CreateCharacteristicAsync(Chr, new GattLocalCharacteristicParameters
                {
                    CharacteristicProperties = GattCharacteristicProperties.Write | GattCharacteristicProperties.Notify,
                    WriteProtectionLevel = GattProtectionLevel.Plain,
                    ReadProtectionLevel = GattProtectionLevel.Plain
                });
                if (cr.Error != BluetoothError.Success) { Peripheral = false; return; }
                provider = r.ServiceProvider;
                local = cr.Characteristic;
                local.WriteRequested += OnWrite;
                local.SubscribedClientsChanged += OnSubs;
                var ap = new GattServiceProviderAdvertisingParameters { IsConnectable = true, IsDiscoverable = true };
                try { ap.ServiceData = new byte[] { (byte)(nodeId >> 24), (byte)(nodeId >> 16), (byte)(nodeId >> 8), (byte)nodeId }.AsBuffer(); }
                catch { }                                       // Windows 10 before 2004: no number in the advertisement
                provider.StartAdvertising(ap);
            }
            catch { Peripheral = false; provider = null; local = null; }
        }

        async void OnWrite(GattLocalCharacteristic s, GattWriteRequestedEventArgs a)
        {
            var def = a.GetDeferral();
            try
            {
                var req = await a.GetRequestAsync();
                if (req == null) return;
                var data = req.Value.ToArray();
                if (req.Option == GattWriteOption.WriteWithResponse) req.Respond();
                Peer p; lock (gate) servers.TryGetValue(a.Session.DeviceId.Id, out p);
                if (p != null && p.Ready && data.Length > 0) Core.OnFrame(p.Link, data);
            }
            catch { }
            finally { def.Complete(); }
        }

        void OnSubs(GattLocalCharacteristic s, object _)
        {
            var now = s.SubscribedClients.ToList();
            var ids = new HashSet<string>(now.Select(c => c.Session.DeviceId.Id));
            var up = new List<Peer>(); List<Peer> gone;
            lock (gate)
            {
                foreach (var c in now)
                {
                    var id = c.Session.DeviceId.Id;
                    if (servers.ContainsKey(id)) continue;
                    var p = new Peer { ClientId = id, Client = c, Frame = Math.Max(20, (int)c.MaxNotificationSize) };
                    servers[id] = p; up.Add(p);
                }
                gone = servers.Values.Where(p => !ids.Contains(p.ClientId)).ToList();
            }
            foreach (var p in gone) Drop(p);
            foreach (var p in up) Up(p);
        }

        // ------------------------------------------------------------------- looking (we connect to them)
        void StartWatcher()
        {
            try
            {
                // no filter: the number that decides who connects comes in the scan response, which carries no service list
                watcher = new BluetoothLEAdvertisementWatcher { ScanningMode = BluetoothLEScanningMode.Active };
                watcher.Received += OnAdv;
                watcher.Start();
            }
            catch { Central = false; watcher = null; }
        }

        static readonly byte[] SvcLe = SvcLittleEndian();
        static byte[] SvcLittleEndian()
        {
            var hex = Svc.ToString("N");
            var be = Enumerable.Range(0, 16).Select(i => Convert.ToByte(hex.Substring(i * 2, 2), 16)).ToArray();
            return be.Reverse().ToArray();
        }

        void OnAdv(BluetoothLEAdvertisementWatcher w, BluetoothLEAdvertisementReceivedEventArgs a)
        {
            bool ours = a.Advertisement.ServiceUuids.Contains(Svc);
            int pid = 0;
            foreach (var sec in a.Advertisement.DataSections)
            {
                if (sec.DataType != 0x21 || sec.Data.Length < 20) continue;
                var d = sec.Data.ToArray();
                if (!d.Take(16).SequenceEqual(SvcLe)) continue;
                ours = true;
                pid = ((d[16] & 0x7F) << 24) | (d[17] << 16) | (d[18] << 8) | d[19];
            }
            if (!ours) return;
            lock (gate)
            {
                cand.TryGetValue(a.BluetoothAddress, out var c);
                cand[a.BluetoothAddress] = (c.seen == default(DateTime) ? DateTime.UtcNow : c.seen, pid != 0 ? pid : c.pid);
            }
        }

        void Tick()
        {
            var go = new List<ulong>();
            lock (gate)
            {
                var t = DateTime.UtcNow;
                foreach (var kv in cand.ToList())
                {
                    if (t - kv.Value.seen > TimeSpan.FromSeconds(30)) { cand.Remove(kv.Key); continue; }
                    if (clients.ContainsKey(kv.Key) || clients.Count + go.Count >= MaxClients) continue;
                    if (cool.TryGetValue(kv.Key, out var until) && t < until) continue;
                    int pid = kv.Value.pid;
                    if (pid == nodeId) continue;
                    if (pid == 0 && t - kv.Value.seen < TimeSpan.FromSeconds(2)) continue;   // wait a moment for the number
                    if (pid != 0 && Peripheral && provider != null && pid < nodeId) continue;  // one link per pair: the smaller number connects
                    go.Add(kv.Key);
                    cool[kv.Key] = t.AddSeconds(20);
                }
                foreach (var a in go) clients[a] = new Peer { Addr = a };
            }
            foreach (var a in go) _ = Connect(a);
            List<Peer> stuck;
            lock (gate) stuck = byLink.Values.Where(p => p.Ready && !p.Busy).ToList();
            foreach (var p in stuck) Pump(p);
        }

        async Task Connect(ulong addr)
        {
            Peer p; lock (gate) clients.TryGetValue(addr, out p);
            if (p == null) return;
            try
            {
                p.Dev = await BluetoothLEDevice.FromBluetoothAddressAsync(addr);
                if (p.Dev == null) { Drop(p); return; }
                p.Dev.ConnectionStatusChanged += (d, _) => { if (d.ConnectionStatus == BluetoothConnectionStatus.Disconnected) Drop(p); };
                try { p.Session = await GattSession.FromDeviceIdAsync(p.Dev.BluetoothDeviceId); p.Session.MaintainConnection = true; } catch { }
                var sr = await p.Dev.GetGattServicesForUuidAsync(Svc, BluetoothCacheMode.Uncached);
                var svc = sr.Status == GattCommunicationStatus.Success ? sr.Services.FirstOrDefault() : null;
                if (svc == null) { Drop(p); return; }
                var cr = await svc.GetCharacteristicsForUuidAsync(Chr, BluetoothCacheMode.Uncached);
                p.Ch = cr.Status == GattCommunicationStatus.Success ? cr.Characteristics.FirstOrDefault() : null;
                if (p.Ch == null) { Drop(p); return; }
                p.Ch.ValueChanged += (c, e) => { if (p.Ready) Core.OnFrame(p.Link, e.CharacteristicValue.ToArray()); };
                var st = await p.Ch.WriteClientCharacteristicConfigurationDescriptorAsync(GattClientCharacteristicConfigurationDescriptorValue.Notify);
                if (st != GattCommunicationStatus.Success) { Drop(p); return; }
                p.Frame = p.Session != null ? Math.Max(20, (int)p.Session.MaxPduSize - 3) : 20;
                if (p.Session != null) p.Session.MaxPduSizeChanged += (s, _) => { if (p.Ready) Core.LinkFrame(p.Link, Math.Max(20, (int)s.MaxPduSize - 3)); };
                Up(p);
            }
            catch { Drop(p); }
        }

        // ------------------------------------------------------------------- links
        void Up(Peer p)
        {
            lock (gate) { if (p.Dead) return; p.Link = nextLink++; p.Ready = true; byLink[p.Link] = p; }
            Core.LinkUp(p.Link, p.Frame);
            LinkUp?.Invoke(p.Link);
            Changed();
            Pump(p);
        }

        void Drop(Peer p)
        {
            bool wasReady;
            lock (gate)
            {
                if (p.Dead) return;
                p.Dead = true; wasReady = p.Ready; p.Ready = false;
                if (wasReady) byLink.Remove(p.Link);
                if (p.ClientId != null) servers.Remove(p.ClientId);
                else { clients.Remove(p.Addr); cool[p.Addr] = DateTime.UtcNow.AddSeconds(8); }
            }
            if (wasReady) { Core.LinkDown(p.Link); LinkDown?.Invoke(p.Link); }
            try { p.Session?.Dispose(); } catch { }
            try { p.Dev?.Dispose(); } catch { }
            Changed();
        }

        public event Action<int> LinkUp, LinkDown, LinkIdle;

        /// Write the waiting frames to one neighbour, one at a time.
        async void Pump(Peer p)
        {
            lock (gate) { if (p.Busy) { p.Again = true; return; } p.Busy = true; p.Again = false; }
            try
            {
                while (true)
                {
                    if (!p.Ready) break;
                    if (p.Pending == null) p.Pending = Core.Poll(p.Link);
                    if (p.Pending == null)
                    {
                        lock (gate) { if (!p.Again) { p.Busy = false; break; } p.Again = false; }
                        continue;
                    }
                    bool ok = false;
                    try
                    {
                        var buf = p.Pending.AsBuffer();
                        if (p.Ch != null) ok = await p.Ch.WriteValueAsync(buf, GattWriteOption.WriteWithResponse) == GattCommunicationStatus.Success;
                        else if (local != null && p.Client != null)
                        {
                            var res = await local.NotifyValueAsync(buf, p.Client);
                            ok = res.Status == GattCommunicationStatus.Success;
                        }
                    }
                    catch { ok = false; }
                    if (ok || ++p.Tries >= 3) { p.Pending = null; p.Tries = 0; }
                    else await Task.Delay(60);
                }
            }
            finally { lock (gate) p.Busy = false; }
            if (p.Ready) LinkIdle?.Invoke(p.Link);
        }

        // ------------------------------------------------------------------- MeshCore.IHost
        public void Kick(int link) { Peer p; lock (gate) byLink.TryGetValue(link, out p); if (p != null) Task.Run(() => Pump(p)); }
        public long Now() => DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();
        public bool Accept(int type, byte[] data) => type != MeshCore.T_MSG || MeshEvent.Check(data, DateTimeOffset.UtcNow.ToUnixTimeSeconds()) != null;
        public void Deliver(int type, byte[] data, int from)
        {
            if (type == MeshCore.T_MSG) EventIn?.Invoke(Encoding.UTF8.GetString(data));
            else DataIn?.Invoke(type, data, from);
        }
        public event Action<int, byte[], int> DataIn;

        public bool Publish(string json)
        {
            var b = Encoding.UTF8.GetBytes(json);
            if (MeshEvent.Check(b, DateTimeOffset.UtcNow.ToUnixTimeSeconds()) == null) return false;
            Task.Run(() => Core.Send(MeshCore.T_MSG, b));
            return true;
        }

        void Changed() { try { StateChanged?.Invoke(); } catch { } }
    }
}
