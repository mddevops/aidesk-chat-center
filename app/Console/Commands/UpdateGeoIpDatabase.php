<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\Http;

class UpdateGeoIpDatabase extends Command
{
    protected $signature = 'aidesk:geoip-update {--month= : Database month as YYYY-MM, default current}';

    protected $description = 'Download the DB-IP Lite city database (CC BY 4.0, https://db-ip.com) used for visitor geography';

    public function handle(): int
    {
        $path = (string) config('chat.geoip_path');
        $months = $this->option('month') ? [$this->option('month')] : [now()->format('Y-m'), now()->subMonth()->format('Y-m')];
        foreach ($months as $month) {
            $archive = tempnam(sys_get_temp_dir(), 'dbip');
            $response = Http::timeout(600)->withOptions(['sink' => $archive])->get("https://download.db-ip.com/free/dbip-city-lite-{$month}.mmdb.gz");
            if (! $response->successful()) {
                @unlink($archive);

                continue;
            }
            @mkdir(dirname($path), 0775, true);
            $temporary = $path.'.tmp';
            $in = gzopen($archive, 'rb');
            $out = fopen($temporary, 'wb');
            while (! gzeof($in)) {
                fwrite($out, gzread($in, 1 << 20));
            }
            fclose($out);
            gzclose($in);
            @unlink($archive);
            rename($temporary, $path);
            $this->info("GeoIP database {$month} installed. Data by DB-IP.com (CC BY 4.0).");

            return self::SUCCESS;
        }
        $this->error('GeoIP database could not be downloaded.');

        return self::FAILURE;
    }
}
