#nullable enable

namespace SmartCityAccra.Api.Sms;

/// <summary>One language residents can get texts in. Draft means no native speaker has checked the wording yet.</summary>
public sealed record SmsLanguage(string Code, string Name, string EnglishName, bool Ready, bool Draft);

/// <summary>
/// The texts residents get, in each language. English is the source. Twi, Ga, Ewe and Hausa are drafts written without a
/// native speaker and must be checked before a real alert goes out in them. Dagbani is listed but not offered until a
/// native speaker writes it, as in HealthConnect (Prosit 2). {area} and {time} are filled in when an alert is sent.
/// </summary>
public static class SmsTexts
{
    public const string Prefix = "SmartCity Accra: ";

    public static readonly IReadOnlyList<SmsLanguage> Languages =
    [
        new("en", "English", "English", Ready: true, Draft: false),
        new("tw", "Twi", "Twi (Akan)", Ready: true, Draft: true),
        new("gaa", "Gã", "Ga", Ready: true, Draft: true),
        new("ee", "Eʋegbe", "Ewe", Ready: true, Draft: true),
        new("ha", "Hausa", "Hausa", Ready: true, Draft: true),
        new("dag", "Dagbanli", "Dagbani", Ready: false, Draft: true),
    ];

    /// <summary>Alert kinds staff can send. Each needs an area; water, power and bin also need a time such as "18:00 to 20:00".</summary>
    public static readonly IReadOnlyList<string> Kinds = ["flood", "water", "power", "bin", "air"];

    public static bool NeedsTime(string kind) => kind is "water" or "power" or "bin";

    private static readonly Dictionary<string, Dictionary<string, string>> Texts = new()
    {
        ["en"] = new()
        {
            ["welcome"] = "You will get alerts for {area} by SMS. To stop them, open the SmartCity app and go to Me.",
            ["flood"] = "Flood warning for {area}. Heavy rain is coming. Keep away from drains and low roads.",
            ["water"] = "No water supply in {area} {time}. Store water now.",
            ["power"] = "Power in {area} may go off {time} so that supply is shared fairly.",
            ["bin"] = "Rubbish pickup in {area} is {time}. Put your bin out.",
            ["air"] = "The air in {area} is unhealthy today. Keep children and older people indoors if you can.",
        },
        ["tw"] = new()
        {
            ["welcome"] = "Wobɛnya {area} ho nkra wɔ SMS so. Sɛ wopɛ sɛ egyae a, bue SmartCity app no na kɔ Me.",
            ["flood"] = "Nsuyiri ho kɔkɔbɔ ma {area}. Osu kɛse reba. Twe wo ho fi nsukwan ne akwan a ɛda fam ho.",
            ["water"] = "Nsuo remma {area} {time}. Kora nsuo seesei.",
            ["power"] = "Kanea betumi adum wɔ {area} {time} sɛnea ɛbɛyɛ a obiara benya bi.",
            ["bin"] = "Wɔbɛba abɛfa nwura wɔ {area} {time}. Fa wo nwura kɛntɛn no si abɔnten.",
            ["air"] = "Mframa a ɛwɔ {area} nnɛ nye mma apɔmuden. Sɛ wobetumi a, ma mmofra ne mpanyimfoɔ ntena fie.",
        },
        ["gaa"] = new()
        {
            ["welcome"] = "Obaanine {area} he saji nɔ yɛ SMS nɔ. Kɛ ootao ni otsi, gbele SmartCity app lɛ ni oyaa Me.",
            ["flood"] = "Nu ni baawo {area} he kɔkɔbɔ. Nugbɔ wulu miiba. Kaaya nugbɛi kɛ gbɛjegbɛi ni yɔɔ shikpɔŋ he lɛ ahe.",
            ["water"] = "Nu ebaaa {area} {time}. Toɔ nu amrɔ nɛɛ.",
            ["power"] = "Kanea baanyɛ adumɔ yɛ {area} {time} koni mɔ fɛɛ mɔ ana eko.",
            ["bin"] = "Abaaba ashɔ mumɔ yɛ {area} {time}. Kɛ o mumɔ tumpaa lɛ aya gbɛjegbɛ lɛ nɔ.",
            ["air"] = "Kɔɔyɔɔ ni yɔɔ {area} ŋmɛnɛ ehiii kɛha hewalɛ. Kɛ obaanyɛ lɛ, ha gbekɛbii kɛ onukpai ahi shĩa.",
        },
        ["ee"] = new()
        {
            ["welcome"] = "Àxɔ {area} ŋuti nyatakakawo le SMS dzi. Ne èdi be yewoatsi, ʋu SmartCity app la eye nàyi Me.",
            ["flood"] = "Tsiɖɔɖɔ ƒe nuxlɔ̃ame na {area}. Tsi gã le dzadzam. Dzo le tsiʋewo kple mɔ siwo le anyigba gbɔ.",
            ["water"] = "Tsi madza le {area} {time} o. Dzra tsi ɖo fifia.",
            ["power"] = "Kanyi ate ŋu atsi le {area} {time} be amesiame nakpɔ ɖe.",
            ["bin"] = "Woava xɔ gbeɖuɖɔ le {area} {time}. Tsɔ wò gbeɖuɖɔgaze ɖo mɔ to.",
            ["air"] = "Ya si le {area} egbea mede na lãmesẽ o. Ne àte ŋui la, na ɖeviwo kple ametsitsiwo nanɔ aƒeme.",
        },
        ["ha"] = new()
        {
            ["welcome"] = "Za ka rika samun sanarwa game da {area} ta SMS. Don dakatar da su, bude manhajar SmartCity ka je Me.",
            ["flood"] = "Gargadin ambaliya a {area}. Ruwan sama mai yawa na zuwa. Ku nisanci magudanan ruwa da hanyoyi masu gangara.",
            ["water"] = "Ba za a samu ruwa a {area} {time} ba. Ku tara ruwa yanzu.",
            ["power"] = "Wutar lantarki na iya daukewa a {area} {time} domin kowa ya samu rabo.",
            ["bin"] = "Za a kwashe shara a {area} {time}. Ku fitar da kwandon sharar ku.",
            ["air"] = "Iskar {area} ba ta da kyau ga lafiya yau. In zai yiwu, ku bar yara da tsofaffi a gida.",
        },
    };

    public static bool IsOffered(string? code) => Languages.Any(l => l.Ready && l.Code == code);

    /// <summary>The text for <paramref name="kind"/> in <paramref name="language"/>, falling back to English.</summary>
    public static string Render(string kind, string language, string area, string? time = null)
    {
        var table = Texts.TryGetValue(language, out var own) && own.ContainsKey(kind) ? own : Texts["en"];
        return Prefix + table[kind].Replace("{area}", area, StringComparison.Ordinal).Replace("{time}", time ?? "", StringComparison.Ordinal).Replace("  ", " ", StringComparison.Ordinal);
    }
}
